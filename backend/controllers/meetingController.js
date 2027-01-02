import Meeting from '../models/Meeting.js';
import MeetingSubmission from '../models/MeetingSubmission.js';
import Employee from '../models/Employee.js';
import User from '../models/User.js';
import { ALL_ROLES, HR_ADMIN_ROLES } from '../constants/roles.js';
import { deleteLocalFile, formatFileUrl } from '../utils/fileUtils.js';
import { notifyUser } from '../utils/notificationHub.js';

const formatReadableDateTime = (value) => {
  if (!value) return 'N/A';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return 'N/A';
  return d.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

/**
 * Helper: send meeting notification asynchronously to all active users (never blocks API response)
 */
const notifyMeetingEveryone = ({
  subject,
  message,
  priority = 'normal',
  channels = ['in_app', 'telegram'],
  linkedEntity = null,
  actorId = null
}) => {
  setImmediate(async () => {
    try {
      const users = await User.find({ accountStatus: 'active' }).select('email telegramChatId');
      await Promise.allSettled(
        users.map((u) =>
          notifyUser({
            recipient: u,
            subject,
            message,
            channels,
            category: 'hr',
            priority,
            targetPath: '/hr/meetings',
            buttonText: 'Open Meetings',
            linkedEntity,
            actorId
          })
        )
      );
    } catch (err) {
      console.error('[Meetings] Failed to dispatch notifications:', err.message);
    }
  });
};

/**
 * Helper: format submitter display name from Employee record or User email
 */
const resolveUserDisplayName = async (user) => {
  if (!user) return 'Staff Member';
  try {
    const emp = await Employee.findOne({ user: user._id }).select('name');
    if (emp?.name) {
      const full = `${emp.name.first || ''} ${emp.name.middle || ''} ${emp.name.last || ''}`.trim();
      if (full) return full;
    }
  } catch {
    // Fallback to email
  }
  return user.email || 'Staff Member';
};

/**
 * Helper: normalize selected requiredRoles
 */
const parseRequiredRoles = (raw) => {
  if (!raw) return [];
  let arr = raw;
  if (typeof raw === 'string') {
    arr = JSON.parse(raw);
  }
  if (!Array.isArray(arr)) return [];

  const seen = new Set();
  const normalized = [];
  for (const item of arr) {
    const role = typeof item === 'string' ? item.trim().toLowerCase() : String(item?.role || '').trim().toLowerCase();
    if (!role) continue;
    if (!ALL_ROLES.includes(role)) {
      throw new Error(`Invalid role: ${role}`);
    }
    if (seen.has(role)) continue;
    seen.add(role);
    normalized.push(role);
  }
  return normalized;
};

/**
 * Helper: get the single shared submission deadline for a meeting
 */
const getMeetingDeadline = (meeting) => {
  if (meeting?.submissionDeadline) {
    return new Date(meeting.submissionDeadline);
  }
  if (Array.isArray(meeting?.roleDeadlines) && meeting.roleDeadlines.length > 0 && meeting.roleDeadlines[0]?.deadline) {
    return new Date(meeting.roleDeadlines[0].deadline);
  }
  return null;
};

/**
 * Helper: attach computed lock status uniformly to meeting, roles, and submissions
 */
const enrichMeeting = (meetingDoc, submissions = []) => {
  const now = Date.now();
  const obj = typeof meetingDoc.toObject === 'function' ? meetingDoc.toObject() : { ...meetingDoc };

  const deadlineDate = getMeetingDeadline(obj);
  const isLocked = deadlineDate ? now > deadlineDate.getTime() : false;

  const roles =
    Array.isArray(obj.requiredRoles) && obj.requiredRoles.length > 0
      ? obj.requiredRoles
      : (obj.roleDeadlines || []).map((rd) => rd.role);

  obj.submissionDeadline = deadlineDate;
  obj.requiredRoles = roles;
  obj.isLocked = isLocked;

  obj.roleDeadlines = roles.map((role) => ({
    role,
    deadline: deadlineDate,
    isLocked
  }));

  obj.submissions = submissions.map((sub) => {
    const s = typeof sub.toObject === 'function' ? sub.toObject() : { ...sub };
    return {
      ...s,
      deadline: deadlineDate,
      isLocked
    };
  });

  return obj;
};

/**
 * @desc    Create a new meeting schedule with a single shared submission deadline for all roles
 * @route   POST /api/meetings
 * @access  Private (HR / CEO / CAO)
 */
export const createMeeting = async (req, res) => {
  try {
    const { title, description, meetingDate, submissionDeadline, requiredRoles, roleDeadlines, location, agenda, status } = req.body;

    if (!title || !meetingDate) {
      return res.status(400).json({
        success: false,
        message: 'Meeting title and meeting date are required.'
      });
    }

    const parsedMeetingDate = new Date(meetingDate);
    if (Number.isNaN(parsedMeetingDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: 'Invalid meeting date.'
      });
    }

    const rawDeadline = submissionDeadline || (Array.isArray(roleDeadlines) && roleDeadlines[0]?.deadline);
    if (!rawDeadline) {
      return res.status(400).json({
        success: false,
        message: 'A submission deadline is required.'
      });
    }

    const parsedDeadline = new Date(rawDeadline);
    if (Number.isNaN(parsedDeadline.getTime())) {
      return res.status(400).json({
        success: false,
        message: 'Invalid submission deadline.'
      });
    }

    let roles = [];
    try {
      roles = parseRequiredRoles(requiredRoles !== undefined ? requiredRoles : roleDeadlines);
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }

    const meeting = await Meeting.create({
      title: String(title).trim(),
      description: description ? String(description).trim() : '',
      meetingDate: parsedMeetingDate,
      submissionDeadline: parsedDeadline,
      requiredRoles: roles,
      location: location ? String(location).trim() : '',
      agenda: agenda ? String(agenda).trim() : '',
      status: status && ['scheduled', 'completed', 'cancelled'].includes(status) ? status : 'scheduled',
      roleDeadlines: roles.map((role) => ({ role, deadline: parsedDeadline, notes: '' })),
      createdBy: req.user._id
    });

    const populated = await Meeting.findById(meeting._id).populate('createdBy', 'email roles');

    notifyMeetingEveryone({
      subject: `New Meeting Scheduled: ${meeting.title}`,
      message:
        `A new meeting has been scheduled.\n` +
        `Date: ${formatReadableDateTime(meeting.meetingDate)}\n` +
        `Submission Deadline (All Roles): ${formatReadableDateTime(meeting.submissionDeadline)}` +
        (meeting.location ? `\nLocation: ${meeting.location}` : '') +
        (roles.length > 0 ? `\nRequired Roles: ${roles.join(', ')}` : ''),
      priority: 'high',
      channels: ['in_app', 'telegram', 'email'],
      linkedEntity: { entityType: 'Meeting', entityId: meeting._id },
      actorId: req.user._id
    });

    return res.status(201).json({
      success: true,
      message: 'Meeting scheduled successfully.',
      data: enrichMeeting(populated, [])
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Get all meetings (with per-role lock status and submission counts)
 *          All authenticated users can view schedules and reports read-only.
 * @route   GET /api/meetings
 * @access  Private (All authenticated roles)
 */
export const getMeetings = async (req, res) => {
  try {
    const { status, search } = req.query;
    const query = {};

    if (status && ['scheduled', 'completed', 'cancelled'].includes(status)) {
      query.status = status;
    }
    if (search && String(search).trim()) {
      const regex = new RegExp(String(search).trim(), 'i');
      query.$or = [{ title: regex }, { description: regex }, { location: regex }];
    }

    const meetings = await Meeting.find(query)
      .sort({ meetingDate: -1 })
      .populate('createdBy', 'email roles')
      .populate('updatedBy', 'email roles');

    const meetingIds = meetings.map((m) => m._id);
    const submissions = await MeetingSubmission.find({ meeting: { $in: meetingIds } })
      .sort({ createdAt: -1 })
      .populate('submittedBy', 'email roles');

    const subsByMeeting = new Map();
    for (const sub of submissions) {
      const key = String(sub.meeting);
      if (!subsByMeeting.has(key)) subsByMeeting.set(key, []);
      subsByMeeting.get(key).push(sub);
    }

    const enriched = meetings.map((m) => enrichMeeting(m, subsByMeeting.get(String(m._id)) || []));

    return res.status(200).json({
      success: true,
      count: enriched.length,
      data: enriched
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Get single meeting with all submitted reports (read-only for everyone)
 * @route   GET /api/meetings/:id
 * @access  Private (All authenticated roles)
 */
export const getMeetingById = async (req, res) => {
  try {
    const meeting = await Meeting.findById(req.params.id)
      .populate('createdBy', 'email roles')
      .populate('updatedBy', 'email roles');

    if (!meeting) {
      return res.status(404).json({ success: false, message: 'Meeting not found.' });
    }

    const submissions = await MeetingSubmission.find({ meeting: meeting._id })
      .sort({ createdAt: -1 })
      .populate('submittedBy', 'email roles');

    notifyMeetingEveryone({
      subject: `Meeting Updated: ${meeting.title}`,
      message:
        `HR updated the meeting schedule.\n` +
        `Status: ${meeting.status}\n` +
        `Date: ${formatReadableDateTime(meeting.meetingDate)}\n` +
        `Submission Deadline (All Roles): ${formatReadableDateTime(effectiveDeadline)}` +
        (meeting.location ? `\nLocation: ${meeting.location}` : ''),
      priority: meeting.status === 'cancelled' ? 'urgent' : 'normal',
      channels: ['in_app', 'telegram', 'email'],
      linkedEntity: { entityType: 'Meeting', entityId: meeting._id },
      actorId: req.user._id
    });

    return res.status(200).json({
      success: true,
      data: enrichMeeting(meeting, submissions)
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Update meeting schedule and/or per-role deadlines
 * @route   PUT /api/meetings/:id
 * @access  Private (HR / CEO / CAO)
 */
export const updateMeeting = async (req, res) => {
  try {
    const meeting = await Meeting.findById(req.params.id);
    if (!meeting) {
      return res.status(404).json({ success: false, message: 'Meeting not found.' });
    }

    const { title, description, meetingDate, submissionDeadline, requiredRoles, roleDeadlines, location, agenda, status } = req.body;

    if (title !== undefined) meeting.title = String(title).trim();
    if (description !== undefined) meeting.description = String(description).trim();
    if (location !== undefined) meeting.location = String(location).trim();
    if (agenda !== undefined) meeting.agenda = String(agenda).trim();
    if (status !== undefined && ['scheduled', 'completed', 'cancelled'].includes(status)) {
      meeting.status = status;
    }
    if (meetingDate !== undefined) {
      const parsedMeetingDate = new Date(meetingDate);
      if (Number.isNaN(parsedMeetingDate.getTime())) {
        return res.status(400).json({ success: false, message: 'Invalid meeting date.' });
      }
      meeting.meetingDate = parsedMeetingDate;
    }
    if (submissionDeadline !== undefined) {
      const parsedDeadline = new Date(submissionDeadline);
      if (Number.isNaN(parsedDeadline.getTime())) {
        return res.status(400).json({ success: false, message: 'Invalid submission deadline.' });
      }
      meeting.submissionDeadline = parsedDeadline;
    }
    if (requiredRoles !== undefined || roleDeadlines !== undefined) {
      try {
        meeting.requiredRoles = parseRequiredRoles(requiredRoles !== undefined ? requiredRoles : roleDeadlines);
      } catch (err) {
        return res.status(400).json({ success: false, message: err.message });
      }
    }
    const effectiveDeadline = getMeetingDeadline(meeting);
    if (effectiveDeadline) {
      meeting.submissionDeadline = effectiveDeadline;
      meeting.roleDeadlines = (meeting.requiredRoles || []).map((role) => ({
        role,
        deadline: effectiveDeadline,
        notes: ''
      }));
    }

    meeting.updatedBy = req.user._id;
    await meeting.save();

    const populated = await Meeting.findById(meeting._id)
      .populate('createdBy', 'email roles')
      .populate('updatedBy', 'email roles');
    const submissions = await MeetingSubmission.find({ meeting: meeting._id })
      .sort({ createdAt: -1 })
      .populate('submittedBy', 'email roles');

    notifyMeetingEveryone({
      subject: `Meeting Updated: ${meeting.title}`,
      message:
        `HR updated the meeting schedule.\n` +
        `Status: ${meeting.status}\n` +
        `Date: ${formatReadableDateTime(meeting.meetingDate)}\n` +
        `Submission Deadline (All Roles): ${formatReadableDateTime(effectiveDeadline)}` +
        (meeting.location ? `\nLocation: ${meeting.location}` : ''),
      priority: meeting.status === 'cancelled' ? 'urgent' : 'normal',
      channels: ['in_app', 'telegram', 'email'],
      linkedEntity: { entityType: 'Meeting', entityId: meeting._id },
      actorId: req.user._id
    });

    return res.status(200).json({
      success: true,
      message: 'Meeting updated successfully.',
      data: enrichMeeting(populated, submissions)
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Delete a meeting schedule (only HR/CEO/CAO)
 * @route   DELETE /api/meetings/:id
 * @access  Private (HR / CEO / CAO)
 */
export const deleteMeeting = async (req, res) => {
  try {
    const meeting = await Meeting.findById(req.params.id);
    if (!meeting) {
      return res.status(404).json({ success: false, message: 'Meeting not found.' });
    }

    const submissions = await MeetingSubmission.find({ meeting: meeting._id });
    for (const sub of submissions) {
      if (sub.fileUrl) {
        deleteLocalFile(sub.fileUrl);
      }
    }
    await MeetingSubmission.deleteMany({ meeting: meeting._id });
    await Meeting.findByIdAndDelete(meeting._id);

    notifyMeetingEveryone({
      subject: `Meeting Removed: ${meeting.title}`,
      message: `The meeting "${meeting.title}" scheduled for ${formatReadableDateTime(meeting.meetingDate)} has been removed by HR.`,
      priority: 'high',
      channels: ['in_app', 'telegram', 'email'],
      actorId: req.user._id
    });

    return res.status(200).json({
      success: true,
      message: 'Meeting and its submissions deleted successfully.'
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Submit a meeting document/report for a specific role (before that role's deadline)
 * @route   POST /api/meetings/:id/submissions
 * @access  Private (User holding the specified role, before deadline)
 */
export const createSubmission = async (req, res) => {
  try {
    const meeting = await Meeting.findById(req.params.id);
    if (!meeting) {
      if (req.file) deleteLocalFile(formatFileUrl('meetings', req.file.filename));
      return res.status(404).json({ success: false, message: 'Meeting not found.' });
    }

    if (meeting.status === 'cancelled') {
      if (req.file) deleteLocalFile(formatFileUrl('meetings', req.file.filename));
      return res.status(400).json({ success: false, message: 'Cannot submit documents to a cancelled meeting.' });
    }

    const { role, title, summary } = req.body;
    const normalizedRole = String(role || '').trim().toLowerCase();

    if (!normalizedRole || !ALL_ROLES.includes(normalizedRole)) {
      if (req.file) deleteLocalFile(formatFileUrl('meetings', req.file.filename));
      return res.status(400).json({ success: false, message: 'Please specify a valid role.' });
    }

    // Enforce the single shared deadline FIRST: nobody can upload after deadline (not even own role)
    const effectiveDeadline = getMeetingDeadline(meeting);
    if (effectiveDeadline && Date.now() > effectiveDeadline.getTime()) {
      if (req.file) deleteLocalFile(formatFileUrl('meetings', req.file.filename));
      return res.status(423).json({
        success: false,
        locked: true,
        message: 'The submission deadline has passed. Uploads are locked (read-only for everyone).'
      });
    }

    // Strict role ownership check: caller must hold the role they are submitting for
    const callerRoles = (req.user.roles || []).map((r) => String(r).toLowerCase());
    if (!callerRoles.includes(normalizedRole)) {
      if (req.file) deleteLocalFile(formatFileUrl('meetings', req.file.filename));
      return res.status(403).json({
        success: false,
        message: `You do not hold the '${normalizedRole}' role and cannot submit reports on its behalf.`
      });
    }

    // Check role is requested for this meeting
    const meetingRoles =
      Array.isArray(meeting.requiredRoles) && meeting.requiredRoles.length > 0
        ? meeting.requiredRoles
        : (meeting.roleDeadlines || []).map((rd) => rd.role);
    if (!meetingRoles.includes(normalizedRole)) {
      if (req.file) deleteLocalFile(formatFileUrl('meetings', req.file.filename));
      return res.status(400).json({
        success: false,
        message: `The '${normalizedRole}' role is not assigned to submit a report for this meeting.`
      });
    }

    if (!title || !String(title).trim()) {
      if (req.file) deleteLocalFile(formatFileUrl('meetings', req.file.filename));
      return res.status(400).json({ success: false, message: 'Report title is required.' });
    }

    const submittedByName = await resolveUserDisplayName(req.user);

    const fileUrl = req.file ? formatFileUrl('meetings', req.file.filename) : null;

    const submission = await MeetingSubmission.create({
      meeting: meeting._id,
      role: normalizedRole,
      title: String(title).trim(),
      summary: summary ? String(summary).trim() : '',
      fileUrl,
      fileName: req.file ? req.file.originalname : null,
      fileMimeType: req.file ? req.file.mimetype : null,
      fileSize: req.file ? req.file.size : null,
      submittedBy: req.user._id,
      submittedByName
    });

    const populated = await MeetingSubmission.findById(submission._id).populate('submittedBy', 'email roles');

    notifyMeetingEveryone({
      subject: `New Meeting Report Submitted (${normalizedRole.toUpperCase()})`,
      message:
        `${submittedByName} submitted a report for "${meeting.title}".\n` +
        `Role: ${normalizedRole}\n` +
        `Title: ${submission.title}`,
      priority: 'normal',
      channels: ['in_app', 'telegram'],
      linkedEntity: { entityType: 'Meeting', entityId: meeting._id },
      actorId: req.user._id
    });

    return res.status(201).json({
      success: true,
      message: 'Meeting document submitted successfully.',
      data: {
        ...populated.toObject(),
        deadline: effectiveDeadline,
        isLocked: false
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Edit/update a submitted meeting document (ONLY owner holding that role, BEFORE deadline)
 * @route   PUT /api/meetings/:id/submissions/:submissionId
 * @access  Private (Submission owner with matching role, before deadline)
 */
export const updateSubmission = async (req, res) => {
  try {
    const [meeting, submission] = await Promise.all([
      Meeting.findById(req.params.id),
      MeetingSubmission.findById(req.params.submissionId)
    ]);

    if (!meeting) {
      if (req.file) deleteLocalFile(formatFileUrl('meetings', req.file.filename));
      return res.status(404).json({ success: false, message: 'Meeting not found.' });
    }

    if (!submission || String(submission.meeting) !== String(meeting._id)) {
      if (req.file) deleteLocalFile(formatFileUrl('meetings', req.file.filename));
      return res.status(404).json({ success: false, message: 'Submission not found.' });
    }

    // Enforce single shared deadline FIRST: nobody can edit after deadline (not even own role)
    const effectiveDeadline = getMeetingDeadline(meeting);
    if (effectiveDeadline && Date.now() > effectiveDeadline.getTime()) {
      if (req.file) deleteLocalFile(formatFileUrl('meetings', req.file.filename));
      return res.status(423).json({
        success: false,
        locked: true,
        message: 'The submission deadline has passed. Nobody can edit reports (read-only for everyone).'
      });
    }

    // Strict ownership + role check: other persons can ONLY view read-only
    const callerRoles = (req.user.roles || []).map((r) => String(r).toLowerCase());
    const isOwner = String(submission.submittedBy) === String(req.user._id);
    if (!isOwner || !callerRoles.includes(submission.role)) {
      if (req.file) deleteLocalFile(formatFileUrl('meetings', req.file.filename));
      return res.status(403).json({
        success: false,
        message: 'Read-only access: you can only edit your own submitted report for your role.'
      });
    }

    const { title, summary, removeFile } = req.body;

    if (title !== undefined) {
      if (!String(title).trim()) {
        if (req.file) deleteLocalFile(formatFileUrl('meetings', req.file.filename));
        return res.status(400).json({ success: false, message: 'Report title cannot be empty.' });
      }
      submission.title = String(title).trim();
    }
    if (summary !== undefined) {
      submission.summary = String(summary).trim();
    }

    if (req.file) {
      if (submission.fileUrl) {
        deleteLocalFile(submission.fileUrl);
      }
      submission.fileUrl = formatFileUrl('meetings', req.file.filename);
      submission.fileName = req.file.originalname;
      submission.fileMimeType = req.file.mimetype;
      submission.fileSize = req.file.size;
    } else if (removeFile === 'true' || removeFile === true) {
      if (submission.fileUrl) {
        deleteLocalFile(submission.fileUrl);
      }
      submission.fileUrl = null;
      submission.fileName = null;
      submission.fileMimeType = null;
      submission.fileSize = null;
    }

    submission.lastEditedAt = new Date();
    await submission.save();

    const populated = await MeetingSubmission.findById(submission._id).populate('submittedBy', 'email roles');

    const editorName = await resolveUserDisplayName(req.user);
    notifyMeetingEveryone({
      subject: `Meeting Report Updated (${submission.role.toUpperCase()})`,
      message:
        `${editorName} updated a report for "${meeting.title}".\n` +
        `Role: ${submission.role}\n` +
        `Title: ${submission.title}`,
      priority: 'normal',
      channels: ['in_app', 'telegram'],
      linkedEntity: { entityType: 'Meeting', entityId: meeting._id },
      actorId: req.user._id
    });

    return res.status(200).json({
      success: true,
      message: 'Meeting document updated successfully.',
      data: {
        ...populated.toObject(),
        deadline: effectiveDeadline || null,
        isLocked: false
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Delete a submitted meeting document (ONLY owner holding that role, BEFORE deadline)
 * @route   DELETE /api/meetings/:id/submissions/:submissionId
 * @access  Private (Submission owner with matching role, before deadline)
 */
export const deleteSubmission = async (req, res) => {
  try {
    const [meeting, submission] = await Promise.all([
      Meeting.findById(req.params.id),
      MeetingSubmission.findById(req.params.submissionId)
    ]);

    if (!meeting) {
      return res.status(404).json({ success: false, message: 'Meeting not found.' });
    }

    if (!submission || String(submission.meeting) !== String(meeting._id)) {
      return res.status(404).json({ success: false, message: 'Submission not found.' });
    }

    // Enforce single shared deadline FIRST: nobody can delete after deadline (not even own role)
    const effectiveDeadline = getMeetingDeadline(meeting);
    if (effectiveDeadline && Date.now() > effectiveDeadline.getTime()) {
      return res.status(423).json({
        success: false,
        locked: true,
        message: 'The submission deadline has passed. Nobody can delete reports (read-only for everyone).'
      });
    }

    // Strict ownership + role check: other persons can ONLY view read-only
    const callerRoles = (req.user.roles || []).map((r) => String(r).toLowerCase());
    const isOwner = String(submission.submittedBy) === String(req.user._id);
    if (!isOwner || !callerRoles.includes(submission.role)) {
      return res.status(403).json({
        success: false,
        message: 'Read-only access: you can only delete your own submitted report for your role.'
      });
    }

    if (submission.fileUrl) {
      deleteLocalFile(submission.fileUrl);
    }
    await MeetingSubmission.findByIdAndDelete(submission._id);

    const deleterName = await resolveUserDisplayName(req.user);
    notifyMeetingEveryone({
      subject: `Meeting Report Deleted (${submission.role.toUpperCase()})`,
      message:
        `${deleterName} deleted the report "${submission.title}" for "${meeting.title}".\n` +
        `Role: ${submission.role}`,
      priority: 'normal',
      channels: ['in_app', 'telegram'],
      linkedEntity: { entityType: 'Meeting', entityId: meeting._id },
      actorId: req.user._id
    });

    return res.status(200).json({
      success: true,
      message: 'Meeting document deleted successfully.'
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
