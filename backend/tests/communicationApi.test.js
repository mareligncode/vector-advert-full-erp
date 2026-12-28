import assert from 'assert';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import authRoutes from '../routes/authRoutes.js';
import uploadRoutes from '../routes/uploadRoutes.js';
import communicationRoutes from '../routes/communicationRoutes.js';
import User from '../models/User.js';
import Employee from '../models/Employee.js';
import CommunicationNote from '../models/CommunicationNote.js';
import Notification from '../models/Notification.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import CalendarEvent from '../models/CalendarEvent.js';
import Reminder from '../models/Reminder.js';
import { ROLES } from '../constants/roles.js';
import { generateToken } from '../middleware/authMiddleware.js';
import { processDueReminders } from '../workers/reminderWorker.js';

const PORT = 5094;
const BASE_URL = `http://localhost:${PORT}`;

async function apiFetch(path, { method = 'GET', token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function runTests() {
  console.log('🚀 Starting Communication Module End-to-End API Integration Tests...\n');

  const mongoURI =
    process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/vector_advert_full_erp_test';
  await mongoose.connect(mongoURI);

  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  app.use('/api/upload', uploadRoutes);
  app.use('/api/communication', communicationRoutes);

  const server = app.listen(PORT);

  const testEmails = [
    'comm.manager@commtest.vector',
    'comm.emp@commtest.vector',
    'comm.other@commtest.vector'
  ];

  let managerUser;
  let empUser;
  let otherUser;
  let managerToken;
  let empToken;
  let otherToken;

  const cleanup = async () => {
    const users = await User.find({ email: { $in: testEmails } }).select('_id');
    const userIds = users.map((u) => u._id);
    if (userIds.length > 0) {
      const convs = await Conversation.find({ 'participants.user': { $in: userIds } }).select('_id');
      const convIds = convs.map((c) => c._id);
      await Promise.all([
        CommunicationNote.deleteMany({ author: { $in: userIds } }),
        Notification.deleteMany({ recipient: { $in: userIds } }),
        Message.deleteMany({ conversationId: { $in: convIds } }),
        Conversation.deleteMany({ _id: { $in: convIds } }),
        CalendarEvent.deleteMany({ organizer: { $in: userIds } }),
        Reminder.deleteMany({ owner: { $in: userIds } }),
        Employee.deleteMany({ user: { $in: userIds } }),
        User.deleteMany({ _id: { $in: userIds } })
      ]);
    }
  };

  try {
    await cleanup();

    managerUser = await User.create({
      email: testEmails[0],
      password: 'Password123!',
      roles: [ROLES.HR_MANAGER]
    });
    empUser = await User.create({
      email: testEmails[1],
      password: 'Password123!',
      roles: [ROLES.EMPLOYEE]
    });
    otherUser = await User.create({
      email: testEmails[2],
      password: 'Password123!',
      roles: [ROLES.EMPLOYEE]
    });

    managerToken = generateToken(managerUser._id);
    empToken = generateToken(empUser._id);
    otherToken = generateToken(otherUser._id);

    // ---------------------------------------------------------
    // 1. Security & Phase 1 Pre-Fixes Verification
    // ---------------------------------------------------------
    const unauthUpload = await apiFetch('/api/upload/single', { method: 'POST' });
    assert.strictEqual(unauthUpload.status, 401, 'Upload must require auth');

    const badCategory = await apiFetch('/api/upload/single?category=../../controllers', {
      method: 'POST',
      token: empToken
    });
    assert.strictEqual(badCategory.status, 400, 'Traversal upload category must be rejected');

    const badTgAuth = await apiFetch('/api/auth/telegram/webapp-auth', {
      method: 'POST',
      body: { initData: 'invalid' }
    });
    assert.strictEqual(badTgAuth.status, 401);
    console.log('✅ 1. Upload protection, path-traversal guard, and Telegram auth endpoint verified');

    // ---------------------------------------------------------
    // 2. Notes & Announcements RBAC + Acknowledgments
    // ---------------------------------------------------------
    const forbiddenAnnounce = await apiFetch('/api/communication/notes', {
      method: 'POST',
      token: empToken,
      body: {
        title: 'Unauthorized Notice',
        content: 'Should fail',
        kind: 'announcement',
        pinned: true
      }
    });
    assert.strictEqual(forbiddenAnnounce.status, 403);

    const createdAnnounce = await apiFetch('/api/communication/notes', {
      method: 'POST',
      token: managerToken,
      body: {
        title: 'Holiday Office Hours',
        content: 'Office closes at 3 PM on Friday.',
        kind: 'announcement',
        targetScope: 'all',
        pinned: true,
        tags: ['policy', 'holiday']
      }
    });
    assert.strictEqual(createdAnnounce.status, 201);
    const announceId = createdAnnounce.data.data._id;

    const empNotes = await apiFetch('/api/communication/notes?pinned=true', { token: empToken });
    assert.strictEqual(empNotes.status, 200);
    assert.ok(empNotes.data.data.some((n) => n._id === announceId));

    const ackRes = await apiFetch(`/api/communication/notes/${announceId}/acknowledge`, {
      method: 'POST',
      token: empToken
    });
    assert.strictEqual(ackRes.status, 200);
    assert.strictEqual(ackRes.data.data.acknowledgedBy.length, 1);

    const forbiddenDelete = await apiFetch(`/api/communication/notes/${announceId}`, {
      method: 'DELETE',
      token: empToken
    });
    assert.strictEqual(forbiddenDelete.status, 403);

    // Checklist-only note creation, search & item toggle
    const checklistNoteRes = await apiFetch('/api/communication/notes', {
      method: 'POST',
      token: empToken,
      body: {
        title: 'Site Prep Checklist',
        kind: 'personal',
        checklist: [
          { text: 'Pack vinyl banner', checked: false },
          { text: 'Bring laser measure', checked: false }
        ]
      }
    });
    assert.strictEqual(checklistNoteRes.status, 201);
    const checklistNoteId = checklistNoteRes.data.data._id;
    const firstItemId = checklistNoteRes.data.data.checklist[0]._id;

    const toggleRes = await apiFetch(
      `/api/communication/notes/${checklistNoteId}/checklist/${firstItemId}`,
      {
        method: 'PATCH',
        token: empToken,
        body: { checked: true }
      }
    );
    assert.strictEqual(toggleRes.status, 200);
    assert.strictEqual(toggleRes.data.data.checklist[0].checked, true);

    const checklistSearch = await apiFetch('/api/communication/notes?search=vinyl', {
      token: empToken
    });
    assert.strictEqual(checklistSearch.status, 200);
    assert.ok(checklistSearch.data.data.some((n) => n._id === checklistNoteId));
    console.log('✅ 2. Notes & Announcements RBAC, visibility, checklist & acknowledgment verified');

    // ---------------------------------------------------------
    // 3. Conversations, Messages, @Mentions & Long-Polling Wakeup
    // ---------------------------------------------------------
    const convRes1 = await apiFetch('/api/communication/conversations', {
      method: 'POST',
      token: empToken,
      body: { type: 'direct', participantIds: [managerUser._id] }
    });
    const convRes2 = await apiFetch('/api/communication/conversations', {
      method: 'POST',
      token: managerToken,
      body: { type: 'direct', participantIds: [empUser._id] }
    });
    assert.strictEqual(convRes1.data.data._id, convRes2.data.data._id, '1:1 DM must deduplicate');
    const convId = convRes1.data.data._id;

    // Isolation check: otherUser cannot read or post in DM
    const otherRead = await apiFetch(`/api/communication/conversations/${convId}/messages`, {
      token: otherToken
    });
    assert.strictEqual(otherRead.status, 404);

    // Start HTTP long-poll before sending message; verify immediate wakeup
    const sinceIso = new Date().toISOString();
    const pollStart = Date.now();
    const pollPromise = apiFetch(
      `/api/communication/events/poll?since=${encodeURIComponent(sinceIso)}`,
      { token: managerToken }
    );

    await new Promise((r) => setTimeout(r, 150));

    const sendMsg = await apiFetch(`/api/communication/conversations/${convId}/messages`, {
      method: 'POST',
      token: empToken,
      body: {
        body: 'Hi Manager, please review the proof!',
        mentions: [managerUser._id]
      }
    });
    assert.strictEqual(sendMsg.status, 201);

    const pollResult = await pollPromise;
    const pollDuration = Date.now() - pollStart;
    assert.strictEqual(pollResult.status, 200);
    assert.ok(pollResult.data.data.events.length >= 1, 'Long-poll must wake up with live event');
    assert.ok(pollDuration < 5000, `Long-poll should resolve promptly, took ${pollDuration}ms`);

    const markConvRead = await apiFetch(`/api/communication/conversations/${convId}/read`, {
      method: 'PATCH',
      token: managerToken
    });
    assert.strictEqual(markConvRead.status, 200);
    console.log(`✅ 3. Conversations, @mentions, isolation & HTTP long-polling (${pollDuration}ms) verified`);

    // ---------------------------------------------------------
    // 4. Unified Calendar, Reminder Sync & RSVP
    // ---------------------------------------------------------
    const eventStart = new Date(Date.now() + 3600_000);
    const eventEnd = new Date(eventStart.getTime() + 3600_000);
    const createEvent = await apiFetch('/api/communication/calendar/events', {
      method: 'POST',
      token: managerToken,
      body: {
        title: 'Design Sign-Off Sync',
        startAt: eventStart.toISOString(),
        endAt: eventEnd.toISOString(),
        visibility: 'participants',
        participantIds: [empUser._id],
        remindMinutesBefore: 15,
        attachments: [
          {
            fileName: 'brief-123.pdf',
            originalName: 'brief.pdf',
            fileUrl: '/uploads/communication/brief-123.pdf',
            fileType: 'application/pdf',
            fileSize: 4096
          }
        ]
      }
    });
    assert.strictEqual(createEvent.status, 201);
    assert.strictEqual(createEvent.data.data.attachments.length, 1);
    const eventId = createEvent.data.data._id;

    const rsvpRes = await apiFetch(`/api/communication/calendar/events/${eventId}/rsvp`, {
      method: 'PATCH',
      token: empToken,
      body: { rsvpStatus: 'accepted' }
    });
    assert.strictEqual(rsvpRes.status, 200);

    const calStart = new Date(Date.now() - 86400_000).toISOString();
    const calEnd = new Date(Date.now() + 86400_000 * 2).toISOString();
    const calRes = await apiFetch(
      `/api/communication/calendar?start=${encodeURIComponent(calStart)}&end=${encodeURIComponent(calEnd)}`,
      { token: empToken }
    );
    assert.strictEqual(calRes.status, 200);
    const calEventItem = calRes.data.data.find((item) => item.id === eventId);
    assert.ok(calEventItem);
    assert.strictEqual(calEventItem.meta.attachments.length, 1);
    assert.strictEqual(calEventItem.meta.attachments[0].originalName, 'brief.pdf');
    console.log('✅ 4. Unified calendar event creation, reminder sync & RSVP verified');

    // ---------------------------------------------------------
    // 5. Reminders, Async Worker Atomic Dispatch, Snooze & Recurrence
    // ---------------------------------------------------------
    const dueReminder = await apiFetch('/api/communication/reminders', {
      method: 'POST',
      token: empToken,
      body: {
        title: 'Check press calibration',
        notes: 'Verify Roland ink levels',
        remindAt: new Date(Date.now() - 5000).toISOString(),
        priority: 'high',
        recurrence: 'daily',
        channels: { inApp: true, telegram: false, email: false }
      }
    });
    assert.strictEqual(dueReminder.status, 201);
    const reminderId = dueReminder.data.data._id;

    // Owner isolation check
    const managerSnoozeAttempt = await apiFetch(`/api/communication/reminders/${reminderId}/snooze`, {
      method: 'PATCH',
      token: managerToken,
      body: { minutes: 10 }
    });
    assert.strictEqual(managerSnoozeAttempt.status, 404);

    // Worker dispatch (1st pass dispatches, 2nd pass dispatches 0 duplicates)
    const firstPass = await processDueReminders();
    const secondPass = await processDueReminders();
    assert.ok(firstPass >= 1, 'Due reminder should be dispatched');
    assert.strictEqual(secondPass, 0, 'Duplicate dispatch must be prevented');

    // Verify in-app notification created by worker
    const empNotifs = await apiFetch('/api/communication/notifications?category=reminder', {
      token: empToken
    });
    assert.strictEqual(empNotifs.status, 200);
    assert.ok(empNotifs.data.data.some((n) => n.title.includes('Check press calibration')));

    // Snooze then Complete (spawning daily recurrence)
    const snoozeRes = await apiFetch(`/api/communication/reminders/${reminderId}/snooze`, {
      method: 'PATCH',
      token: empToken,
      body: { minutes: 30 }
    });
    assert.strictEqual(snoozeRes.status, 200);
    assert.strictEqual(snoozeRes.data.data.status, 'snoozed');
    assert.strictEqual(snoozeRes.data.data.notificationDispatched, false);

    const completeRes = await apiFetch(`/api/communication/reminders/${reminderId}/complete`, {
      method: 'PATCH',
      token: empToken
    });
    assert.strictEqual(completeRes.status, 200);
    assert.strictEqual(completeRes.data.data.status, 'completed');
    assert.ok(completeRes.data.nextOccurrence, 'Recurring reminder must spawn next occurrence');
    console.log('✅ 5. Reminder worker atomic dispatch, snooze, recurrence & isolation verified');

    // ---------------------------------------------------------
    // 6. Dashboard & Notification Read/Dismiss Flow
    // ---------------------------------------------------------
    const dashRes = await apiFetch('/api/communication/dashboard', { token: empToken });
    assert.strictEqual(dashRes.status, 200);
    assert.ok(dashRes.data.data.counts.unreadNotifications >= 1);
    assert.ok(dashRes.data.data.counts.pinnedNotes >= 1);

    const readAllRes = await apiFetch('/api/communication/notifications/read-all', {
      method: 'PATCH',
      token: empToken,
      body: {}
    });
    assert.strictEqual(readAllRes.status, 200);

    const empNotifsAfter = await apiFetch('/api/communication/notifications?isRead=false', {
      token: empToken
    });
    assert.strictEqual(empNotifsAfter.data.unreadCount, 0);
    console.log('✅ 6. Communication dashboard counts & notification mark-all-read verified');

    console.log('\n🎉 ALL COMMUNICATION E2E API INTEGRATION TESTS PASSED SUCCESSFULLY!');
  } finally {
    await cleanup();
    server.close();
    await mongoose.disconnect();
  }
}

runTests().catch((err) => {
  console.error('❌ Communication E2E API tests failed:', err);
  process.exit(1);
});
