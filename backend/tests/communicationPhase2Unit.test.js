import assert from 'assert';
import mongoose from 'mongoose';
import {
  emitToUser,
  emitToUsers,
  subscribeUser,
  wakeReminderWorker,
  subscribeReminderWake
} from '../utils/communicationEvents.js';
import { computeNextReminderDate } from '../utils/reminderUtils.js';
import {
  parseCalendarRange,
  normalizeProjectedCalendarItem
} from '../services/communicationCalendarService.js';
import { escapeRegex } from '../controllers/communicationCoreController.js';
import communicationRoutes from '../routes/communicationRoutes.js';
import { communicationPaths } from '../docs/paths/communicationPaths.js';

async function runTests() {
  console.log('🧪 Running Communication Phase 2 Unit Tests...\n');

  // 1. Event bus pub/sub & deduplication
  const u1 = new mongoose.Types.ObjectId();
  const u2 = new mongoose.Types.ObjectId();
  const received1 = [];
  const received2 = [];

  const unsub1 = subscribeUser(u1, (e) => received1.push(e));
  const unsub2 = subscribeUser(u2, (e) => received2.push(e));

  emitToUser(u1, { type: 'notification', data: { title: 'Hello' } });
  emitToUsers([u1, u1, u2], { type: 'message', data: { body: 'Ping' } });

  assert.strictEqual(received1.length, 2);
  assert.strictEqual(received2.length, 1);
  assert.ok(received1[0].timestamp);

  unsub1();
  unsub2();
  emitToUser(u1, { type: 'notification', data: {} });
  assert.strictEqual(received1.length, 2);
  console.log('✅ communicationEvents pub/sub & unsubscribe verified');

  // 2. Reminder worker wakeups
  let woke = 0;
  const unsubWake = subscribeReminderWake(() => {
    woke += 1;
  });
  wakeReminderWorker();
  unsubWake();
  wakeReminderWorker();
  assert.strictEqual(woke, 1);
  console.log('✅ Reminder worker wakeup verified');

  // 3. Recurrence calculation (daily, weekly, monthly clamping)
  assert.strictEqual(computeNextReminderDate(new Date(), 'none'), null);

  const daily = computeNextReminderDate(new Date('2026-12-25T09:00:00Z'), 'daily');
  assert.strictEqual(daily.toISOString(), '2026-12-26T09:00:00.000Z');

  const weekly = computeNextReminderDate(new Date('2026-12-25T09:00:00Z'), 'weekly');
  assert.strictEqual(weekly.toISOString(), '2027-01-01T09:00:00.000Z');

  const monthOverflow = computeNextReminderDate(new Date('2026-01-31T09:00:00Z'), 'monthly');
  assert.strictEqual(monthOverflow.getUTCMonth(), 1); // February (0-indexed)
  console.log('✅ Recurrence date calculation verified');

  // 4. Calendar range parsing & normalization
  const { start, end } = parseCalendarRange('2026-12-01', '2026-12-31');
  assert.ok(start < end);
  assert.throws(() => parseCalendarRange('invalid-date', '2026-12-31'), /Invalid start or end/);
  assert.throws(() => parseCalendarRange('2026-12-31', '2026-12-01'), /end date must be after/);

  const normalized = normalizeProjectedCalendarItem({
    id: '123',
    source: 'FollowUp',
    category: 'crm',
    title: 'Client Call',
    startAt: '2026-12-26T10:00:00Z'
  });
  assert.strictEqual(normalized.color, '#3b82f6');
  assert.strictEqual(normalized.targetPath, '/front-desk');
  assert.strictEqual(normalized.editable, false);
  console.log('✅ Calendar range parsing & projection normalization verified');

  // 5. Regex escaping
  assert.strictEqual(escapeRegex('a+b*(c)?[d]'), 'a\\+b\\*\\(c\\)\\?\\[d\\]');
  console.log('✅ Regex escaping verified');

  // 6. Router & Swagger path parity
  const routerPaths = new Set();
  for (const layer of communicationRoutes.stack || []) {
    if (!layer.route) continue;
    const openApiPath = `/api/communication${layer.route.path === '/' ? '' : layer.route.path}`.replace(
      /:([A-Za-z0-9_]+)/g,
      '{$1}'
    );
    for (const [method, enabled] of Object.entries(layer.route.methods || {})) {
      if (enabled) routerPaths.add(`${method.toUpperCase()} ${openApiPath}`);
    }
  }

  const docPaths = new Set();
  for (const [p, ops] of Object.entries(communicationPaths)) {
    for (const m of Object.keys(ops)) {
      docPaths.add(`${m.toUpperCase()} ${p}`);
    }
  }

  for (const routeOp of routerPaths) {
    assert.ok(docPaths.has(routeOp), `Missing OpenAPI doc for ${routeOp}`);
  }
  console.log(`✅ All ${routerPaths.size} Communication API operations matched in Swagger docs`);

  console.log('\n🎉 ALL COMMUNICATION PHASE 2 UNIT TESTS PASSED SUCCESSFULLY!');
}

runTests().catch((err) => {
  console.error('❌ Communication Phase 2 unit tests failed:', err);
  process.exit(1);
});
