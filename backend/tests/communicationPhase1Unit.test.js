import assert from 'assert';
import mongoose from 'mongoose';
import CommunicationNote from '../models/CommunicationNote.js';
import Notification from '../models/Notification.js';
import Conversation, { buildDirectConversationKey } from '../models/Conversation.js';
import Message from '../models/Message.js';
import CalendarEvent from '../models/CalendarEvent.js';
import Reminder from '../models/Reminder.js';
import { sanitizeUploadCategory } from '../middleware/uploadMiddleware.js';
import { escapeTelegramHtml } from '../utils/notificationHub.js';

async function runTests() {
  console.log('🧪 Running Communication Phase 1 Unit Tests...\n');

  const userA = new mongoose.Types.ObjectId();
  const userB = new mongoose.Types.ObjectId();

  // 1. CommunicationNote validation & defaults
  const note = new CommunicationNote({
    title: 'Q1 Design Standup Notes',
    content: 'Finalize billboard proofs before Friday.',
    kind: 'announcement',
    author: userA,
    targetScope: 'all',
    pinned: true
  });
  await note.validate();
  assert.strictEqual(note.isArchived, false);
  assert.strictEqual(note.pinned, true);

  const badNote = new CommunicationNote({
    title: 'Bad kind',
    content: 'Invalid',
    kind: 'invalid_kind',
    author: userA
  });
  await assert.rejects(() => badNote.validate(), /is not a valid enum value/);

  const checklistOnlyNote = new CommunicationNote({
    title: 'Pre-print Checklist',
    kind: 'personal',
    author: userA,
    checklist: [{ text: 'Verify CMYK profile', checked: false }]
  });
  await checklistOnlyNote.validate();
  assert.strictEqual(checklistOnlyNote.checklist.length, 1);
  assert.strictEqual(checklistOnlyNote.checklist[0].checked, false);

  const emptyNote = new CommunicationNote({
    title: 'Empty Note',
    kind: 'personal',
    author: userA
  });
  await assert.rejects(() => emptyNote.validate(), /Note content or at least one checklist item is required/);
  console.log('✅ CommunicationNote schema validated');

  // 2. Notification validation & defaults
  const notification = new Notification({
    recipient: userA,
    category: 'reminder',
    priority: 'high',
    title: 'Call Client X',
    message: 'Follow-up scheduled in 15 minutes',
    targetPath: '/communication/reminders'
  });
  await notification.validate();
  assert.strictEqual(notification.isRead, false);
  assert.strictEqual(notification.channelsDelivered.inApp, true);
  assert.ok(notification.expiresAt instanceof Date);
  console.log('✅ Notification schema validated');

  // 3. Conversation & directKey determinism
  const key1 = buildDirectConversationKey(userA, userB);
  const key2 = buildDirectConversationKey(userB, userA);
  assert.strictEqual(key1, key2);

  const conv = new Conversation({
    type: 'direct',
    participants: [{ user: userA }, { user: userB }],
    directKey: key1,
    createdBy: userA
  });
  await conv.validate();

  const emptyConv = new Conversation({
    type: 'group',
    title: 'Empty',
    participants: [],
    createdBy: userA
  });
  await assert.rejects(() => emptyConv.validate(), /at least one participant/);
  console.log('✅ Conversation schema & directKey validated');

  // 4. Message body/attachment validation
  const msg = new Message({
    conversationId: conv._id,
    sender: userA,
    body: 'Hello team!'
  });
  await msg.validate();

  const emptyMsg = new Message({
    conversationId: conv._id,
    sender: userA,
    body: '   '
  });
  await assert.rejects(() => emptyMsg.validate(), /must contain text or at least one attachment/);
  console.log('✅ Message schema validated');

  // 5. CalendarEvent date range validation
  const startAt = new Date('2026-12-26T10:00:00Z');
  const endAt = new Date('2026-12-26T11:00:00Z');
  const event = new CalendarEvent({
    title: 'Weekly Production Sync',
    eventType: 'meeting',
    startAt,
    endAt,
    organizer: userA,
    participants: [{ user: userB }],
    remindMinutesBefore: 15,
    attachments: [
      {
        fileName: 'agenda-123.pdf',
        originalName: 'agenda.pdf',
        fileUrl: '/uploads/communication/agenda-123.pdf',
        fileType: 'application/pdf',
        fileSize: 2048
      }
    ]
  });
  await event.validate();
  assert.strictEqual(event.attachments.length, 1);

  const invertedEvent = new CalendarEvent({
    title: 'Broken Event',
    startAt: endAt,
    endAt: startAt,
    organizer: userA
  });
  await assert.rejects(() => invertedEvent.validate(), /endAt must be greater than or equal to startAt/);
  console.log('✅ CalendarEvent schema validated');

  // 6. Reminder defaults & enum checks
  const reminder = new Reminder({
    owner: userA,
    title: 'Submit monthly VAT report',
    remindAt: new Date('2026-12-26T09:00:00Z'),
    recurrence: 'monthly'
  });
  await reminder.validate();
  assert.strictEqual(reminder.status, 'pending');
  assert.strictEqual(reminder.notificationDispatched, false);
  assert.strictEqual(reminder.channels.inApp, true);
  assert.strictEqual(reminder.channels.telegram, true);
  assert.strictEqual(reminder.channels.email, false);
  console.log('✅ Reminder schema validated');

  // 7. Upload category sanitization & traversal protection
  assert.strictEqual(sanitizeUploadCategory(undefined), 'attachments');
  assert.strictEqual(sanitizeUploadCategory('communication'), 'communication');
  assert.strictEqual(sanitizeUploadCategory('field-visits'), 'field-visits');
  assert.strictEqual(sanitizeUploadCategory('../../controllers'), null);
  assert.strictEqual(sanitizeUploadCategory('../secrets'), null);
  assert.strictEqual(sanitizeUploadCategory('unknown_folder'), null);
  console.log('✅ Upload category allowlist & traversal guard verified');

  // 8. Telegram HTML escaping
  assert.strictEqual(
    escapeTelegramHtml('<script>alert("x") & test</script>'),
    '&lt;script&gt;alert("x") &amp; test&lt;/script&gt;'
  );
  console.log('✅ Telegram HTML escaping verified');

  console.log('\n🎉 ALL COMMUNICATION PHASE 1 UNIT TESTS PASSED SUCCESSFULLY!');
}

runTests().catch((err) => {
  console.error('❌ Communication Phase 1 unit tests failed:', err);
  process.exit(1);
});
