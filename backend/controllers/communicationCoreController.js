import mongoose from 'mongoose';
import CommunicationNote from '../models/CommunicationNote.js';
import Notification from '../models/Notification.js';
import Conversation, { buildDirectConversationKey } from '../models/Conversation.js';
import Message from '../models/Message.js';
import CalendarEvent from '../models/CalendarEvent.js';
import Reminder from '../models/Reminder.js';
import User from '../models/User.js';
import Employee from '../models/Employee.js';
import {
  ALL_ROLES,
  EXECUTIVE_ROLES,
  MANAGEMENT_ROLES
} from '../constants/roles.js';
import {
  emitToUser,
  emitToUsers,
  subscribeUser
} from '../utils/communicationEvents.js';
import { notifyUser } from '../utils/notificationHub.js';
import { getUnifiedCalendarItems } from '../services/communicationCalendarService.js';
import {
  sanitizeAttachments,
  sanitizeChecklist
} from '../utils/communicationSanitizers.js';

const LONG_POLL_TIMEOUT_MS = 25_000;

export const escapeRegex = (value) =>
  String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const hasAnyRole = (user, roles) =>
  Array.isArray(user?.roles) && user.roles.some((r) => roles.includes(r));

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const buildNoteVisibilityFilter = async (user) => {
  const employee = await Employee.findOne({ user: user._id }).select('department').lean();
  const userRoles = Array.isArray(user.roles) ? user.roles : [];
  const orConditions = [
    { author: user._id },
    { sharedWithUsers: user._id },
    { targetScope: 'all' },
    { targetScope: 'roles', targetRoles: { $in: userRoles } }
  ];
  if (employee?.department) {
    orConditions.push({ targetScope: 'department', targetDepartment: employee.department });
  }
  return orConditions;
};

// ==========================================
// 1. Dashboard & HTTP Long Polling
// ==========================================

export const getCommunicationDashboard = async (req, res) => {
  try {
    const userId = req.user._id;
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    const noteVisibility = await buildNoteVisibilityFilter(req.user);

    const [
      unreadNotificationsCount,
      recentNotifications,
      conversations,
      overdueRemindersCount,
      todayRemindersCount,
      dueReminders,
      pinnedNotesCount,
      pinnedNotes,
      todayCalendarItems
    ] = await Promise.all([
      Notification.countDocuments({ recipient: userId, isRead: false }),
      Notification.find({ recipient: userId })
        .sort({ createdAt: -1 })
        .limit(6)
        .populate('actor', 'email roles')
        .lean(),
      Conversation.find({ 'participants.user': userId })
        .sort({ 'lastMessage.sentAt': -1, updatedAt: -1 })
        .limit(8)
        .populate('participants.user', 'email roles')
        .populate('lastMessage.sender', 'email')
        .lean(),
      Reminder.countDocuments({
        owner: userId,
        status: { $in: ['pending', 'snoozed'] },
        remindAt: { $lt: now }
      }),
      Reminder.countDocuments({
        owner: userId,
        status: { $in: ['pending', 'snoozed'] },
        remindAt: { $gte: startOfToday, $lte: endOfToday }
      }),
      Reminder.find({
        owner: userId,
        status: { $in: ['pending', 'snoozed'] },
        remindAt: { $lte: endOfToday }
      })
        .sort({ remindAt: 1 })
        .limit(6)
        .lean(),
      CommunicationNote.countDocuments({
        isArchived: false,
        pinned: true,
        $or: noteVisibility
      }),
      CommunicationNote.find({
        isArchived: false,
        pinned: true,
        $or: noteVisibility
      })
        .sort({ updatedAt: -1 })
        .limit(4)
        .populate('author', 'email roles')
        .lean(),
      getUnifiedCalendarItems({
        user: req.user,
        start: startOfToday,
        end: endOfToday
      })
    ]);

    let unreadMessagesCount = 0;
    const conversationsWithUnread = await Promise.all(
      conversations.map(async (conv) => {
        const me = conv.participants.find((p) => String(p.user?._id || p.user) === String(userId));
        const sinceDate = me?.lastReadAt || new Date(0);
        const unreadCount = await Message.countDocuments({
          conversationId: conv._id,
          sender: { $ne: userId },
          createdAt: { $gt: sinceDate },
          isDeleted: false
        });
        unreadMessagesCount += unreadCount;
        return { ...conv, unreadCount };
      })
    );

    return res.status(200).json({
      success: true,
      data: {
        counts: {
          unreadNotifications: unreadNotificationsCount,
          unreadMessages: unreadMessagesCount,
          overdueReminders: overdueRemindersCount,
          todayReminders: todayRemindersCount,
          dueReminders: overdueRemindersCount + todayRemindersCount,
          pinnedNotes: pinnedNotesCount,
          todayEvents: todayCalendarItems.length
        },
        recentNotifications,
        recentConversations: conversationsWithUnread.slice(0, 5),
        dueReminders,
        pinnedNotes,
        todaySchedule: todayCalendarItems.slice(0, 8)
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const pollCommunicationEvents = async (req, res) => {
  const userId = req.user._id;
  const sinceRaw = req.query.since;
  const sinceDate = sinceRaw ? new Date(sinceRaw) : new Date();
  const validSince = !Number.isNaN(sinceDate.getTime()) ? sinceDate : new Date();

  try {
    // Check if anything already arrived after `since`
    const userConvs = await Conversation.find({ 'participants.user': userId })
      .select('_id')
      .lean();
    const convIds = userConvs.map((c) => c._id);

    const [newNotifications, newMessages] = await Promise.all([
      Notification.find({ recipient: userId, createdAt: { $gt: validSince } })
        .sort({ createdAt: 1 })
        .limit(20)
        .lean(),
      convIds.length > 0
        ? Message.find({
            conversationId: { $in: convIds },
            sender: { $ne: userId },
            createdAt: { $gt: validSince },
            isDeleted: false
          })
            .sort({ createdAt: 1 })
            .limit(20)
            .populate('sender', 'email roles')
            .lean()
        : []
    ]);

    if (newNotifications.length > 0 || newMessages.length > 0) {
      const events = [
        ...newNotifications.map((n) => ({
          type: 'notification',
          data: n,
          timestamp: n.createdAt
        })),
        ...newMessages.map((m) => ({
          type: 'message',
          data: m,
          timestamp: m.createdAt
        }))
      ];
      return res.status(200).json({
        success: true,
        data: {
          events,
          serverTime: new Date().toISOString()
        }
      });
    }
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }

  // Otherwise hold open up to 25s until an event arrives or client disconnects
  let finished = false;
  let timer = null;
  let unsubscribe = null;

  const cleanup = () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    if (unsubscribe) {
      unsubscribe();
      unsubscribe = null;
    }
  };

  const respond = (events) => {
    if (finished || res.headersSent || res.writableEnded) return;
    finished = true;
    cleanup();
    res.status(200).json({
      success: true,
      data: {
        events,
        serverTime: new Date().toISOString()
      }
    });
  };

  unsubscribe = subscribeUser(userId, (eventPayload) => {
    respond([eventPayload]);
  });

  timer = setTimeout(() => {
    respond([]);
  }, LONG_POLL_TIMEOUT_MS);

  req.on('close', () => {
    finished = true;
    cleanup();
  });
};

// ==========================================
// 2. Notes & Notices
// ==========================================

export const getNotes = async (req, res) => {
  try {
    const { kind, pinned, search, archived = 'false', page = 1, limit = 30 } = req.query;
    const visibilityOr = await buildNoteVisibilityFilter(req.user);

    const query = {
      isArchived: archived === 'true',
      $or: visibilityOr
    };

    if (kind && ['personal', 'shared', 'announcement'].includes(kind)) {
      query.kind = kind;
    }
    if (pinned === 'true') {
      query.pinned = true;
    }
    if (search && String(search).trim()) {
      const regex = new RegExp(escapeRegex(String(search).trim()), 'i');
      query.$and = [
        {
          $or: [
            { title: regex },
            { content: regex },
            { tags: regex },
            { 'checklist.text': regex }
          ]
        }
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 30));

    const [total, notes] = await Promise.all([
      CommunicationNote.countDocuments(query),
      CommunicationNote.find(query)
        .sort({ pinned: -1, updatedAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .populate('author', 'email roles')
        .populate('sharedWithUsers', 'email roles')
        .lean()
    ]);

    return res.status(200).json({
      success: true,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      data: notes
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const createNote = async (req, res) => {
  try {
    const {
      title,
      content = '',
      checklist = [],
      kind = 'personal',
      targetScope = 'self',
      sharedWithUsers = [],
      targetRoles = [],
      targetDepartment = '',
      pinned = false,
      tags = [],
      linkedEntity,
      attachments = []
    } = req.body;

    const canBroadcast = hasAnyRole(req.user, [...MANAGEMENT_ROLES, ...EXECUTIVE_ROLES]);
    if ((kind === 'announcement' || pinned === true || targetScope === 'all') && !canBroadcast) {
      return res.status(403).json({
        success: false,
        message: 'Only management or executive roles can publish pinned or company-wide announcements'
      });
    }

    const validRoles = Array.isArray(targetRoles)
      ? targetRoles.filter((r) => ALL_ROLES.includes(r))
      : [];

    const note = await CommunicationNote.create({
      title,
      content,
      checklist: sanitizeChecklist(checklist),
      kind,
      author: req.user._id,
      targetScope: kind === 'personal' ? 'self' : targetScope,
      sharedWithUsers: Array.isArray(sharedWithUsers) ? sharedWithUsers : [],
      targetRoles: validRoles,
      targetDepartment,
      pinned: Boolean(pinned),
      tags: Array.isArray(tags) ? tags : [],
      linkedEntity: linkedEntity || undefined,
      attachments: sanitizeAttachments(attachments)
    });

    const populated = await CommunicationNote.findById(note._id)
      .populate('author', 'email roles')
      .populate('sharedWithUsers', 'email roles');

    // Notify recipients for shared/announcement notes
    if (kind === 'shared' && Array.isArray(sharedWithUsers) && sharedWithUsers.length > 0) {
      await Promise.allSettled(
        sharedWithUsers
          .filter((id) => String(id) !== String(req.user._id))
          .map((recipientId) =>
            notifyUser({
              recipient: recipientId,
              subject: `Shared Note: ${note.title}`,
              message: `${req.user.email} shared a note with you.`,
              channels: ['in_app', 'telegram'],
              category: 'note',
              targetPath: '/communication/notes',
              buttonText: 'View Note',
              linkedEntity: { entityType: 'CommunicationNote', entityId: note._id },
              actorId: req.user._id
            })
          )
      );
    } else if (kind === 'announcement') {
      const userQuery = { _id: { $ne: req.user._id }, accountStatus: 'active' };
      if (targetScope === 'roles' && validRoles.length > 0) {
        userQuery.roles = { $in: validRoles };
      }
      const recipients = await User.find(userQuery).select('_id telegramChatId email').lean();
      await Promise.allSettled(
        recipients.map((u) =>
          notifyUser({
            recipient: u,
            subject: `📌 Announcement: ${note.title}`,
            message: note.content.slice(0, 240),
            channels: ['in_app', 'telegram'],
            category: 'note',
            priority: note.pinned ? 'high' : 'normal',
            targetPath: '/communication/notes',
            buttonText: 'Read Notice',
            linkedEntity: { entityType: 'CommunicationNote', entityId: note._id },
            actorId: req.user._id
          })
        )
      );
    }

    return res.status(201).json({
      success: true,
      message: 'Note created successfully',
      data: populated
    });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

export const updateNote = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid note ID' });
    }
    const note = await CommunicationNote.findById(req.params.id);
    if (!note) {
      return res.status(404).json({ success: false, message: 'Note not found' });
    }

    const isAuthor = String(note.author) === String(req.user._id);
    const isMgmt = hasAnyRole(req.user, [...MANAGEMENT_ROLES, ...EXECUTIVE_ROLES]);
    if (!isAuthor && !(note.kind === 'announcement' && isMgmt)) {
      return res.status(403).json({ success: false, message: 'Not authorized to update this note' });
    }

    const allowedFields = [
      'title',
      'content',
      'targetScope',
      'sharedWithUsers',
      'targetRoles',
      'targetDepartment',
      'tags',
      'linkedEntity',
      'isArchived'
    ];
    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) note[field] = req.body[field];
    });
    if (req.body.checklist !== undefined) {
      note.checklist = sanitizeChecklist(req.body.checklist);
    }
    if (req.body.attachments !== undefined) {
      note.attachments = sanitizeAttachments(req.body.attachments);
    }

    if (req.body.pinned !== undefined) {
      if (req.body.pinned && !isMgmt) {
        return res.status(403).json({ success: false, message: 'Only management can pin notices' });
      }
      note.pinned = Boolean(req.body.pinned);
    }

    await note.save();
    const populated = await CommunicationNote.findById(note._id)
      .populate('author', 'email roles')
      .populate('sharedWithUsers', 'email roles');

    return res.status(200).json({
      success: true,
      message: 'Note updated successfully',
      data: populated
    });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

export const acknowledgeNote = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid note ID' });
    }
    const visibilityOr = await buildNoteVisibilityFilter(req.user);
    const note = await CommunicationNote.findOne({ _id: req.params.id, $or: visibilityOr });
    if (!note) {
      return res.status(404).json({ success: false, message: 'Note not found' });
    }

    const alreadyAcked = note.acknowledgedBy.some(
      (entry) => String(entry.user) === String(req.user._id)
    );
    if (!alreadyAcked) {
      note.acknowledgedBy.push({ user: req.user._id, acknowledgedAt: new Date() });
      await note.save();
    }

    return res.status(200).json({
      success: true,
      message: 'Notice acknowledged',
      data: note
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const toggleNoteChecklistItem = async (req, res) => {
  try {
    if (!isValidId(req.params.id) || !isValidId(req.params.itemId)) {
      return res.status(400).json({ success: false, message: 'Invalid note or checklist item ID' });
    }
    const visibilityOr = await buildNoteVisibilityFilter(req.user);
    const note = await CommunicationNote.findOne({ _id: req.params.id, $or: visibilityOr });
    if (!note) {
      return res.status(404).json({ success: false, message: 'Note not found' });
    }

    const isAuthor = String(note.author) === String(req.user._id);
    const isMgmt = hasAnyRole(req.user, [...MANAGEMENT_ROLES, ...EXECUTIVE_ROLES]);
    if (note.kind === 'announcement' && !isAuthor && !isMgmt) {
      return res.status(403).json({
        success: false,
        message: 'Only management or the author can update announcement checklists'
      });
    }

    const item = note.checklist.id(req.params.itemId);
    if (!item) {
      return res.status(404).json({ success: false, message: 'Checklist item not found' });
    }

    item.checked =
      req.body?.checked !== undefined ? Boolean(req.body.checked) : !item.checked;

    await note.save();
    const populated = await CommunicationNote.findById(note._id)
      .populate('author', 'email roles')
      .populate('sharedWithUsers', 'email roles');

    return res.status(200).json({
      success: true,
      message: 'Checklist item updated',
      data: populated
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteNote = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid note ID' });
    }
    const note = await CommunicationNote.findById(req.params.id);
    if (!note) {
      return res.status(404).json({ success: false, message: 'Note not found' });
    }

    const isAuthor = String(note.author) === String(req.user._id);
    const isExec = hasAnyRole(req.user, EXECUTIVE_ROLES);
    if (!isAuthor && !isExec) {
      return res.status(403).json({ success: false, message: 'Not authorized to delete this note' });
    }

    await note.deleteOne();
    return res.status(200).json({ success: true, message: 'Note deleted' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// 3. Notifications Inbox
// ==========================================

export const getNotifications = async (req, res) => {
  try {
    const { isRead, category, page = 1, limit = 30 } = req.query;
    const query = { recipient: req.user._id };
    if (isRead === 'true') query.isRead = true;
    if (isRead === 'false') query.isRead = false;
    if (category) query.category = category;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 30));

    const [total, unreadCount, notifications] = await Promise.all([
      Notification.countDocuments(query),
      Notification.countDocuments({ recipient: req.user._id, isRead: false }),
      Notification.find(query)
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .populate('actor', 'email roles')
        .lean()
    ]);

    return res.status(200).json({
      success: true,
      total,
      unreadCount,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      data: notifications
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const markNotificationRead = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid notification ID' });
    }
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.user._id },
      { $set: { isRead: true, readAt: new Date() } },
      { new: true }
    );
    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }
    return res.status(200).json({ success: true, data: notification });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const markAllNotificationsRead = async (req, res) => {
  try {
    const filter = { recipient: req.user._id, isRead: false };
    if (req.body?.category) filter.category = req.body.category;

    const result = await Notification.updateMany(filter, {
      $set: { isRead: true, readAt: new Date() }
    });

    return res.status(200).json({
      success: true,
      message: 'Notifications marked as read',
      modifiedCount: result.modifiedCount || 0
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteNotification = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid notification ID' });
    }
    const deleted = await Notification.findOneAndDelete({
      _id: req.params.id,
      recipient: req.user._id
    });
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }
    return res.status(200).json({ success: true, message: 'Notification dismissed' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// 4. Messages & Conversations
// ==========================================

export const getCommunicationUsers = async (req, res) => {
  try {
    const search = String(req.query.search || '').trim();
    const userQuery = { accountStatus: 'active' };
    if (search) {
      userQuery.email = new RegExp(escapeRegex(search), 'i');
    }

    const users = await User.find(userQuery)
      .select('_id email roles telegramUsername')
      .sort({ email: 1 })
      .limit(100)
      .lean();

    const userIds = users.map((u) => u._id);
    const employees = await Employee.find({ user: { $in: userIds } })
      .select('user name department jobTitle profilePhoto')
      .lean();
    const empByUser = new Map(employees.map((e) => [String(e.user), e]));

    const directory = users.map((u) => {
      const emp = empByUser.get(String(u._id));
      const fullName = emp?.name
        ? [emp.name.first, emp.name.last].filter(Boolean).join(' ')
        : u.email.split('@')[0];
      return {
        _id: u._id,
        email: u.email,
        roles: u.roles,
        fullName,
        department: emp?.department || '',
        jobTitle: emp?.jobTitle || '',
        profilePhoto: emp?.profilePhoto || null
      };
    });

    return res.status(200).json({ success: true, data: directory });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getConversations = async (req, res) => {
  try {
    const userId = req.user._id;
    const conversations = await Conversation.find({ 'participants.user': userId })
      .sort({ 'lastMessage.sentAt': -1, updatedAt: -1 })
      .populate('participants.user', 'email roles')
      .populate('lastMessage.sender', 'email')
      .lean();

    const enriched = await Promise.all(
      conversations.map(async (conv) => {
        const me = conv.participants.find((p) => String(p.user?._id || p.user) === String(userId));
        const sinceDate = me?.lastReadAt || new Date(0);
        const unreadCount = await Message.countDocuments({
          conversationId: conv._id,
          sender: { $ne: userId },
          createdAt: { $gt: sinceDate },
          isDeleted: false
        });
        return { ...conv, unreadCount };
      })
    );

    return res.status(200).json({ success: true, data: enriched });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const createOrGetConversation = async (req, res) => {
  try {
    const { type = 'direct', title = '', department = '', participantIds = [], linkedEntity } = req.body;
    const cleanIds = Array.from(
      new Set([String(req.user._id), ...(Array.isArray(participantIds) ? participantIds.map(String) : [])])
    ).filter(isValidId);

    if (type === 'direct') {
      if (cleanIds.length !== 2) {
        return res.status(400).json({
          success: false,
          message: 'Direct conversation requires exactly one other valid participant'
        });
      }
      const directKey = buildDirectConversationKey(cleanIds[0], cleanIds[1]);
      let existing = await Conversation.findOne({ directKey })
        .populate('participants.user', 'email roles');

      if (!existing) {
        existing = await Conversation.create({
          type: 'direct',
          directKey,
          participants: cleanIds.map((id) => ({ user: id, role: 'member' })),
          createdBy: req.user._id
        });
        existing = await Conversation.findById(existing._id).populate('participants.user', 'email roles');
      }

      return res.status(200).json({ success: true, data: existing });
    }

    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Channel or thread title is required' });
    }

    const created = await Conversation.create({
      type,
      title: title.trim(),
      department: department.trim(),
      participants: cleanIds.map((id) => ({
        user: id,
        role: id === String(req.user._id) ? 'admin' : 'member'
      })),
      linkedEntity: linkedEntity || undefined,
      createdBy: req.user._id
    });

    const populated = await Conversation.findById(created._id).populate('participants.user', 'email roles');
    return res.status(201).json({ success: true, data: populated });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

export const getConversationMessages = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid conversation ID' });
    }
    const conv = await Conversation.findOne({
      _id: req.params.id,
      'participants.user': req.user._id
    }).lean();

    if (!conv) {
      return res.status(404).json({ success: false, message: 'Conversation not found' });
    }

    const limitNum = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 50));
    const filter = { conversationId: conv._id, isDeleted: false };
    if (req.query.before && isValidId(req.query.before)) {
      filter._id = { $lt: req.query.before };
    }

    const messages = await Message.find(filter)
      .sort({ createdAt: -1 })
      .limit(limitNum)
      .populate('sender', 'email roles')
      .populate('mentions', 'email roles')
      .populate('replyTo', 'body sender')
      .lean();

    return res.status(200).json({
      success: true,
      data: messages.reverse()
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const sendConversationMessage = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid conversation ID' });
    }
    const conv = await Conversation.findOne({
      _id: req.params.id,
      'participants.user': req.user._id
    });

    if (!conv) {
      return res.status(404).json({ success: false, message: 'Conversation not found' });
    }

    const { body = '', replyTo = null, mentions = [], attachments = [] } = req.body;
    const msg = await Message.create({
      conversationId: conv._id,
      sender: req.user._id,
      body,
      replyTo: replyTo && isValidId(replyTo) ? replyTo : null,
      mentions: Array.isArray(mentions) ? mentions.filter(isValidId) : [],
      attachments: Array.isArray(attachments) ? attachments : []
    });

    const preview =
      body.trim().slice(0, 120) ||
      (attachments.length > 0 ? `📎 Sent ${attachments.length} attachment(s)` : '');

    conv.lastMessage = {
      messageId: msg._id,
      preview,
      sender: req.user._id,
      sentAt: msg.createdAt
    };
    const senderParticipant = conv.participants.find(
      (p) => String(p.user) === String(req.user._id)
    );
    if (senderParticipant) senderParticipant.lastReadAt = msg.createdAt;
    await conv.save();

    const populated = await Message.findById(msg._id)
      .populate('sender', 'email roles')
      .populate('mentions', 'email roles')
      .populate('replyTo', 'body sender')
      .lean();

    const otherParticipants = conv.participants
      .map((p) => String(p.user))
      .filter((id) => id !== String(req.user._id));

    emitToUsers(otherParticipants, {
      type: 'message',
      data: populated
    });

    // Notify @mentioned users (Telegram + In-App)
    const mentionSet = new Set((Array.isArray(mentions) ? mentions : []).map(String));
    if (mentionSet.size > 0) {
      await Promise.allSettled(
        Array.from(mentionSet)
          .filter((id) => id !== String(req.user._id) && otherParticipants.includes(id))
          .map((recipientId) =>
            notifyUser({
              recipient: recipientId,
              subject: `Mention from ${req.user.email}`,
              message: preview || 'You were mentioned in a message',
              channels: ['in_app', 'telegram'],
              category: 'message',
              targetPath: '/communication/messages',
              buttonText: 'Open Messages',
              linkedEntity: { entityType: 'Conversation', entityId: conv._id },
              actorId: req.user._id
            })
          )
      );
    }

    return res.status(201).json({ success: true, data: populated });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

export const markConversationRead = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid conversation ID' });
    }
    const now = new Date();
    const conv = await Conversation.findOneAndUpdate(
      { _id: req.params.id, 'participants.user': req.user._id },
      { $set: { 'participants.$.lastReadAt': now } },
      { new: true }
    );
    if (!conv) {
      return res.status(404).json({ success: false, message: 'Conversation not found' });
    }
    return res.status(200).json({ success: true, lastReadAt: now });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
