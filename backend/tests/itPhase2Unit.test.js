import assert from 'assert';
import mongoose from 'mongoose';
import {
  resolveRequestDefaults,
  buildRequestVisibilityFilter,
  canUserAccessRequest,
  sanitizeRequestForUser,
  assertValidStatusTransition,
  sanitizeITAttachments,
  escapeRegex
} from '../services/itService.js';
import { ROLES } from '../constants/roles.js';
import itRoutes from '../routes/itRoutes.js';
import { itPaths } from '../docs/paths/itPaths.js';

async function runTests() {
  console.log('🧪 Running IT Department Phase 2 Unit Tests...\n');

  const empUser = { _id: new mongoose.Types.ObjectId(), roles: [ROLES.EMPLOYEE] };
  const otherEmp = { _id: new mongoose.Types.ObjectId(), roles: [ROLES.EMPLOYEE] };
  const itStaff = { _id: new mongoose.Types.ObjectId(), roles: [ROLES.IT_STAFF] };
  const caoUser = { _id: new mongoose.Types.ObjectId(), roles: [ROLES.CAO] };
  const secOfficer = { _id: new mongoose.Types.ObjectId(), roles: [ROLES.SECURITY_OFFICER] };
  const itManager = { _id: new mongoose.Types.ObjectId(), roles: [ROLES.IT_MANAGER] };

  // 1. Policy & SLA Defaults
  const now = new Date('2026-12-29T08:00:00Z');
  const newDevice = resolveRequestDefaults({
    category: 'hardware',
    subcategory: 'new_device',
    priority: 'high',
    now
  });
  assert.strictEqual(newDevice.approvalRequired, true);
  assert.strictEqual(newDevice.approvalStatus, 'pending');
  assert.strictEqual(newDevice.isConfidential, false);
  assert.strictEqual(newDevice.slaDueAt.toISOString(), '2026-12-29T16:00:00.000Z');

  const secIncident = resolveRequestDefaults({
    category: 'security',
    subcategory: 'security_incident',
    priority: 'critical',
    now
  });
  assert.strictEqual(secIncident.approvalRequired, true);
  assert.strictEqual(secIncident.approvalStatus, 'pending');
  assert.strictEqual(secIncident.isConfidential, true);
  assert.strictEqual(secIncident.securityClassification, 'critical_incident');
  assert.strictEqual(secIncident.slaDueAt.toISOString(), '2026-12-29T10:00:00.000Z');

  const bugFix = resolveRequestDefaults({
    category: 'software',
    subcategory: 'bug_fixing',
    priority: 'medium',
    now
  });
  assert.strictEqual(bugFix.approvalRequired, true);
  assert.strictEqual(bugFix.approvalStatus, 'pending');
  assert.strictEqual(bugFix.isConfidential, false);

  assert.throws(
    () => resolveRequestDefaults({ category: 'software', subcategory: 'firewall', now }),
    /Invalid subcategory/
  );
  console.log('✅ Policy defaults, confidentiality flags & SLA targets verified');

  // 2. Visibility filters & confidential request access
  const empFilter = buildRequestVisibilityFilter(empUser);
  assert.strictEqual(String(empFilter.requestedByUserId), String(empUser._id));

  const staffFilter = buildRequestVisibilityFilter(itStaff);
  assert.ok(Array.isArray(staffFilter.$or));

  const secFilter = buildRequestVisibilityFilter(secOfficer);
  assert.deepStrictEqual(secFilter, {});

  const confidentialTicket = {
    requestedByUserId: empUser._id,
    assignedToUserId: null,
    isConfidential: true,
    comments: [
      { body: 'Public note', isInternal: false },
      { body: 'Internal forensic trace', isInternal: true }
    ]
  };
  assert.strictEqual(canUserAccessRequest(empUser, confidentialTicket), true);
  assert.strictEqual(canUserAccessRequest(otherEmp, confidentialTicket), false);
  assert.strictEqual(canUserAccessRequest(itStaff, confidentialTicket), false);
  assert.strictEqual(canUserAccessRequest(caoUser, confidentialTicket), false);
  assert.strictEqual(canUserAccessRequest(secOfficer, confidentialTicket), true);
  assert.strictEqual(canUserAccessRequest(itManager, confidentialTicket), true);

  const empView = sanitizeRequestForUser(confidentialTicket, empUser);
  assert.strictEqual(empView.comments.length, 1);
  assert.strictEqual(empView.comments[0].body, 'Public note');

  const mgrView = sanitizeRequestForUser(confidentialTicket, itManager);
  assert.strictEqual(mgrView.comments.length, 2);
  console.log('✅ Visibility filtering, confidential security isolation & internal comment stripping verified');

  // 3. State machine transition validation
  assert.throws(
    () =>
      assertValidStatusTransition(
        { status: 'submitted', approvalRequired: true, approvalStatus: 'pending' },
        'in_progress',
        { user: itStaff }
      ),
    /Invalid status transition|requires approval/
  );

  assert.throws(
    () =>
      assertValidStatusTransition(
        { status: 'approved', approvalRequired: true, approvalStatus: 'pending' },
        'in_progress',
        { user: itStaff }
      ),
    /requires approval/
  );

  assert.throws(
    () =>
      assertValidStatusTransition(
        { status: 'in_progress', approvalRequired: false, approvalStatus: 'not_required' },
        'waiting',
        { user: itStaff }
      ),
    /Valid waitingReason/
  );

  assert.throws(
    () =>
      assertValidStatusTransition(
        { status: 'in_progress', approvalRequired: false, approvalStatus: 'not_required', resolution: '' },
        'completed',
        { user: itStaff }
      ),
    /Resolution summary is required/
  );

  assert.throws(
    () =>
      assertValidStatusTransition(
        {
          status: 'completed',
          approvalRequired: false,
          approvalStatus: 'not_required',
          requestedByUserId: empUser._id
        },
        'verified',
        { user: itStaff }
      ),
    /Only the requester or IT Manager/
  );

  assertValidStatusTransition(
    {
      status: 'completed',
      approvalRequired: false,
      approvalStatus: 'not_required',
      requestedByUserId: empUser._id
    },
    'verified',
    { user: empUser }
  );
  console.log('✅ Ticket state-machine transitions & role guards verified');

  // 4. Attachment sanitization & regex escaping
  const sanitized = sanitizeITAttachments(
    [
      { fileUrl: ' /uploads/it/test.png ', originalName: 'test.png', fileSize: 1024 },
      { fileUrl: '', originalName: 'invalid' },
      null
    ],
    empUser._id
  );
  assert.strictEqual(sanitized.length, 1);
  assert.strictEqual(sanitized[0].fileUrl, '/uploads/it/test.png');
  assert.strictEqual(String(sanitized[0].uploadedBy), String(empUser._id));
  assert.strictEqual(escapeRegex('IT-REQ-[01]?'), 'IT-REQ-\\[01\\]\\?');
  console.log('✅ Attachment sanitizer & regex escaping verified');

  // 5. Router & Swagger path parity
  const routerOps = new Set();
  for (const layer of itRoutes.stack || []) {
    if (!layer.route) continue;
    const openApiPath = `/api/it${layer.route.path === '/' ? '' : layer.route.path}`.replace(
      /:([A-Za-z0-9_]+)/g,
      '{$1}'
    );
    for (const [method, enabled] of Object.entries(layer.route.methods || {})) {
      if (enabled) routerOps.add(`${method.toUpperCase()} ${openApiPath}`);
    }
  }

  const docOps = new Set();
  for (const [p, ops] of Object.entries(itPaths)) {
    for (const m of Object.keys(ops)) {
      docOps.add(`${m.toUpperCase()} ${p}`);
    }
  }

  for (const op of routerOps) {
    assert.ok(docOps.has(op), `Missing OpenAPI doc for ${op}`);
  }
  console.log(`✅ All ${routerOps.size} IT API operations matched in Swagger docs`);

  console.log('\n🎉 ALL IT PHASE 2 UNIT TESTS PASSED SUCCESSFULLY!');
}

runTests().catch((err) => {
  console.error('❌ IT Phase 2 unit tests failed:', err);
  process.exit(1);
});
