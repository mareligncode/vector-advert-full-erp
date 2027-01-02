import mongoose from 'mongoose';
import CalendarEvent from '../models/CalendarEvent.js';
import Reminder from '../models/Reminder.js';
import {
  EXECUTIVE_ROLES,
  MANAGEMENT_ROLES
} from '../constants/roles.js';
import {
  emitToUser,
  emitToUsers,
  wakeReminderWorker
} from '../utils/communicationEvents.js';
import { notifyUser } from '../utils/notificationHub.js';
import { scheduleNextRecurringReminder } from '../utils/reminderUtils.js';
import {
  getUnifiedCalendarItems,
  parseCalendarRange,
  syncCalendarEventReminder
} from '../services/communicationCalendarService.js';
import { sanitizeAttachments } from '../utils/communicationSanitizers.js';

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const hasAnyRole = (user, roles) =>
  Array.isArray(user?.roles) && user.roles.some((r) => roles.includes(r));

// ==========================================
// 1. Unified Calendar & Events
// ==========================================

export const getUnifiedCalendar = async (req, res) => {
  try {
    const { start, end } = parseCalendarRange(req.query.start, req.query.end);
    const sources = req.query.sources
      ? String(req.query.sources)
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : null;

    const items = await getUnifiedCalendarItems({
      user: req.user,
      start,
      end,
      sources
    });

    return res.status(200).json({
      success: true,
      count: items.length,
      range: { start: start.toISOString(), end: end.toISOString() },
      data: items
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message
    });
  }
};

export const createCalendarEvent = async (req, res) => {
  try {
    const {
      title,
      description = '',
      eventType = 'meeting',
      startAt,
      endAt,
      allDay = false,
      visibility = 'participants',
      department = '',
      location = '',
      color = '#00ced1',
      participantIds = [],
      remindMinutesBefore = null,
      linkedEntity,
      attachments = []
    } = req.body;

    const canCompanyEvent = hasAnyRole(req.user, [...MANAGEMENT_ROLES, ...EXECUTIVE_ROLES]);
    if (visibility === 'company' && !canCompanyEvent) {
      return res.status(403).json({
        success: false,
        message: 'Only management or executive roles can create company-wide events'
      });
    }

    const cleanParticipantIds = Array.from(
      new Set((Array.isArray(participantIds) ? participantIds : []).map(String))
    ).filter((id) => isValidId(id) && id !== String(req.user._id));

    const event = await CalendarEvent.create({
      title,
      description,
      eventType,
      startAt,
      endAt: endAt || startAt,
      allDay: Boolean(allDay),
      visibility,
      department,
      location,
      color,
      organizer: req.user._id,
      participants: cleanParticipantIds.map((id) => ({ user: id, rsvpStatus: 'pending' })),
      remindMinutesBefore:
        remindMinutesBefore !== null && remindMinutesBefore !== ''
          ? Number(remindMinutesBefore)
          : null,
      linkedEntity: linkedEntity || undefined,
      attachments: sanitizeAttachments(attachments)
    });

    await syncCalendarEventReminder(event, req.user._id);

    if (cleanParticipantIds.length > 0) {
      await Promise.allSettled(
        cleanParticipantIds.map((recipientId) =>
          notifyUser({
            recipient: recipientId,
            subject: `📅 Calendar Invite: ${event.title}`,
            message: `${req.user.email} invited you on ${new Date(event.startAt).toLocaleString()}${
              event.location ? ` (${event.location})` : ''
            }.`,
            channels: ['in_app', 'telegram'],
            category: 'calendar',
            targetPath: '/communication/calendar',
            buttonText: 'View Calendar',
            linkedEntity: { entityType: 'CalendarEvent', entityId: event._id },
            actorId: req.user._id
          })
        )
      );
      emitToUsers(cleanParticipantIds, { type: 'calendar', data: event.toObject() });
    }

    const populated = await CalendarEvent.findById(event._id)
      .populate('organizer', 'email roles')
      .populate('participants.user', 'email roles');

    return res.status(201).json({
      success: true,
      message: 'Calendar event created',
      data: populated
    });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

export const updateCalendarEvent = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid event ID' });
    }
    const event = await CalendarEvent.findById(req.params.id);
    if (!event) {
      return res.status(404).json({ success: false, message: 'Calendar event not found' });
    }

    if (String(event.organizer) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Only the event organizer can edit this event'
      });
    }

    const canCompanyEvent = hasAnyRole(req.user, [...MANAGEMENT_ROLES, ...EXECUTIVE_ROLES]);
    if (req.body.visibility === 'company' && !canCompanyEvent) {
      return res.status(403).json({
        success: false,
        message: 'Only management or executive roles can publish company-wide events'
      });
    }

    const editable = [
      'title',
      'description',
      'eventType',
      'startAt',
      'endAt',
      'allDay',
      'visibility',
      'department',
      'location',
      'color',
      'remindMinutesBefore',
      'linkedEntity'
    ];
    editable.forEach((field) => {
      if (req.body[field] !== undefined) {
        event[field] = req.body[field];
      }
    });
    if (req.body.attachments !== undefined) {
      event.attachments = sanitizeAttachments(req.body.attachments);
    }

    if (Array.isArray(req.body.participantIds)) {
      const existingMap = new Map(
        event.participants.map((p) => [String(p.user), p.rsvpStatus])
      );
      event.participants = Array.from(new Set(req.body.participantIds.map(String)))
        .filter((id) => isValidId(id) && id !== String(req.user._id))
        .map((id) => ({
          user: id,
          rsvpStatus: existingMap.get(id) || 'pending'
        }));
    }

    await event.save();
    await syncCalendarEventReminder(event, req.user._id);

    const populated = await CalendarEvent.findById(event._id)
      .populate('organizer', 'email roles')
      .populate('participants.user', 'email roles');

    return res.status(200).json({
      success: true,
      message: 'Calendar event updated',
      data: populated
    });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

export const rsvpCalendarEvent = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid event ID' });
    }
    const { rsvpStatus } = req.body;
    if (!['accepted', 'declined', 'pending'].includes(rsvpStatus)) {
      return res.status(400).json({ success: false, message: 'Invalid rsvpStatus' });
    }

    const event = await CalendarEvent.findOneAndUpdate(
      { _id: req.params.id, 'participants.user': req.user._id },
      { $set: { 'participants.$.rsvpStatus': rsvpStatus } },
      { new: true }
    )
      .populate('organizer', 'email roles')
      .populate('participants.user', 'email roles');

    if (!event) {
      return res.status(404).json({ success: false, message: 'Event invitation not found' });
    }

    return res.status(200).json({
      success: true,
      message: `RSVP updated to ${rsvpStatus}`,
      data: event
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteCalendarEvent = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid event ID' });
    }
    const event = await CalendarEvent.findById(req.params.id);
    if (!event) {
      return res.status(404).json({ success: false, message: 'Calendar event not found' });
    }

    const isOrganizer = String(event.organizer) === String(req.user._id);
    const isExec = hasAnyRole(req.user, EXECUTIVE_ROLES);
    if (!isOrganizer && !isExec) {
      return res.status(403).json({ success: false, message: 'Not authorized to delete this event' });
    }

    await Reminder.deleteMany({
      'linkedEntity.entityType': 'CalendarEvent',
      'linkedEntity.entityId': event._id,
      status: { $in: ['pending', 'snoozed'] }
    });
    await event.deleteOne();

    return res.status(200).json({ success: true, message: 'Calendar event deleted' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// 2. Reminders
// ==========================================

export const getReminders = async (req, res) => {
  try {
    const { bucket = 'all', status } = req.query;
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    const query = { owner: req.user._id };

    if (status) {
      query.status = status;
    } else if (bucket === 'overdue') {
      query.status = { $in: ['pending', 'snoozed'] };
      query.remindAt = { $lt: now };
    } else if (bucket === 'today') {
      query.status = { $in: ['pending', 'snoozed'] };
      query.remindAt = { $gte: startOfToday, $lte: endOfToday };
    } else if (bucket === 'upcoming') {
      query.status = { $in: ['pending', 'snoozed'] };
      query.remindAt = { $gt: endOfToday };
    } else if (bucket === 'completed') {
      query.status = 'completed';
    } else {
      query.status = { $ne: 'cancelled' };
    }

    const [reminders, overdueCount, todayCount, upcomingCount, completedCount] = await Promise.all([
      Reminder.find(query)
        .sort({ remindAt: bucket === 'completed' ? -1 : 1 })
        .populate('assignedBy', 'email roles')
        .lean(),
      Reminder.countDocuments({
        owner: req.user._id,
        status: { $in: ['pending', 'snoozed'] },
        remindAt: { $lt: now }
      }),
      Reminder.countDocuments({
        owner: req.user._id,
        status: { $in: ['pending', 'snoozed'] },
        remindAt: { $gte: startOfToday, $lte: endOfToday }
      }),
      Reminder.countDocuments({
        owner: req.user._id,
        status: { $in: ['pending', 'snoozed'] },
        remindAt: { $gt: endOfToday }
      }),
      Reminder.countDocuments({
        owner: req.user._id,
        status: 'completed'
      })
    ]);

    return res.status(200).json({
      success: true,
      counts: {
        overdue: overdueCount,
        today: todayCount,
        upcoming: upcomingCount,
        completed: completedCount
      },
      data: reminders
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const createReminder = async (req, res) => {
  try {
    const {
      ownerId,
      title,
      notes = '',
      remindAt,
      dueAt = null,
      priority = 'medium',
      recurrence = 'none',
      channels,
      linkedEntity
    } = req.body;

    let targetOwner = req.user._id;
    if (ownerId && String(ownerId) !== String(req.user._id)) {
      if (!hasAnyRole(req.user, [...MANAGEMENT_ROLES, ...EXECUTIVE_ROLES])) {
        return res.status(403).json({
          success: false,
          message: 'Only management can assign reminders to other users'
        });
      }
      if (!isValidId(ownerId)) {
        return res.status(400).json({ success: false, message: 'Invalid ownerId' });
      }
      targetOwner = ownerId;
    }

    const reminder = await Reminder.create({
      owner: targetOwner,
      assignedBy: req.user._id,
      title,
      notes,
      remindAt,
      dueAt: dueAt || null,
      priority,
      recurrence,
      channels: {
        inApp: channels?.inApp ?? true,
        telegram: channels?.telegram ?? true,
        email: channels?.email ?? false
      },
      linkedEntity: linkedEntity || undefined
    });

    wakeReminderWorker();
    emitToUser(targetOwner, { type: 'reminder', data: reminder.toObject() });

    return res.status(201).json({
      success: true,
      message: 'Reminder scheduled',
      data: reminder
    });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

export const updateReminder = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid reminder ID' });
    }
    const reminder = await Reminder.findOne({ _id: req.params.id, owner: req.user._id });
    if (!reminder) {
      return res.status(404).json({ success: false, message: 'Reminder not found' });
    }

    const fields = ['title', 'notes', 'dueAt', 'priority', 'recurrence', 'channels', 'linkedEntity'];
    fields.forEach((f) => {
      if (req.body[f] !== undefined) reminder[f] = req.body[f];
    });

    if (req.body.remindAt !== undefined) {
      reminder.remindAt = new Date(req.body.remindAt);
      reminder.notificationDispatched = false;
      reminder.dispatchedAt = null;
      if (reminder.status === 'snoozed') reminder.status = 'pending';
    }

    await reminder.save();
    wakeReminderWorker();
    emitToUser(req.user._id, { type: 'reminder', data: reminder.toObject() });

    return res.status(200).json({
      success: true,
      message: 'Reminder updated',
      data: reminder
    });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

export const snoozeReminder = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid reminder ID' });
    }

    let nextRemindAt = null;
    if (req.body.snoozedUntil) {
      nextRemindAt = new Date(req.body.snoozedUntil);
    } else {
      const minutes = Math.min(43200, Math.max(1, Number(req.body.minutes || 15)));
      nextRemindAt = new Date(Date.now() + minutes * 60_000);
    }

    if (Number.isNaN(nextRemindAt.getTime())) {
      return res.status(400).json({ success: false, message: 'Invalid snooze target time' });
    }

    const reminder = await Reminder.findOneAndUpdate(
      { _id: req.params.id, owner: req.user._id },
      {
        $set: {
          status: 'snoozed',
          snoozedUntil: nextRemindAt,
          remindAt: nextRemindAt,
          notificationDispatched: false,
          dispatchedAt: null
        }
      },
      { new: true }
    );

    if (!reminder) {
      return res.status(404).json({ success: false, message: 'Reminder not found' });
    }

    wakeReminderWorker();
    emitToUser(req.user._id, { type: 'reminder', data: reminder.toObject() });

    return res.status(200).json({
      success: true,
      message: 'Reminder snoozed',
      data: reminder
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const completeReminder = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid reminder ID' });
    }
    const reminder = await Reminder.findOneAndUpdate(
      { _id: req.params.id, owner: req.user._id },
      { $set: { status: 'completed', completedAt: new Date() } },
      { new: true }
    );

    if (!reminder) {
      return res.status(404).json({ success: false, message: 'Reminder not found' });
    }

    const nextOccurrence = await scheduleNextRecurringReminder(reminder);
    if (nextOccurrence) wakeReminderWorker();

    emitToUser(req.user._id, { type: 'reminder', data: reminder.toObject() });

    return res.status(200).json({
      success: true,
      message: 'Reminder completed',
      data: reminder,
      nextOccurrence
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteReminder = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid reminder ID' });
    }
    const deleted = await Reminder.findOneAndDelete({
      _id: req.params.id,
      owner: req.user._id
    });
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Reminder not found' });
    }
    emitToUser(req.user._id, { type: 'reminder', data: { _id: deleted._id, deleted: true } });
    return res.status(200).json({ success: true, message: 'Reminder deleted' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
