import assert from 'assert';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import itRoutes from '../routes/itRoutes.js';
import communicationRoutes from '../routes/communicationRoutes.js';
import User from '../models/User.js';
import Employee from '../models/Employee.js';
import ITServiceRequest from '../models/ITServiceRequest.js';
import ITAsset from '../models/ITAsset.js';
import ITAssetMaintenance from '../models/ITAssetMaintenance.js';
import ITAuditLog from '../models/ITAuditLog.js';
import Notification from '../models/Notification.js';
import { ROLES } from '../constants/roles.js';
import { generateToken } from '../middleware/authMiddleware.js';

const PORT = 5095;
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
  console.log('🚀 Starting IT Department Module End-to-End API Integration Tests...\n');

  const mongoURI =
    process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/vector_advert_full_erp_test';
  await mongoose.connect(mongoURI);

  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use('/api/it', itRoutes);
  app.use('/api/communication', communicationRoutes);

  const server = app.listen(PORT);

  const testEmails = [
    'it.emp1@ittest.vector',
    'it.emp2@ittest.vector',
    'it.staff@ittest.vector',
    'it.manager@ittest.vector',
    'it.security@ittest.vector',
    'it.cao@ittest.vector'
  ];

  const cleanup = async () => {
    const users = await User.find({ email: { $in: testEmails } }).select('_id');
    const userIds = users.map((u) => u._id);
    if (userIds.length > 0) {
      await Promise.all([
        ITServiceRequest.deleteMany({ createdBy: { $in: userIds } }),
        ITAsset.deleteMany({
          $or: [
            { createdBy: { $in: userIds } },
            { serialNumber: { $in: ['SN-MBP-ITTEST-01', 'SN-UPS-ITTEST-02'] } }
          ]
        }),
        ITAssetMaintenance.deleteMany({ createdBy: { $in: userIds } }),
        ITAuditLog.deleteMany({ actorId: { $in: userIds } }),
        Notification.deleteMany({ recipient: { $in: userIds } }),
        Employee.deleteMany({ user: { $in: userIds } }),
        User.deleteMany({ _id: { $in: userIds } })
      ]);
    }
  };

  try {
    await cleanup();

    const [emp1User, emp2User, itStaffUser, itMgrUser, secUser, caoUser] = await Promise.all([
      User.create({ email: testEmails[0], password: 'Password123!', roles: [ROLES.EMPLOYEE] }),
      User.create({ email: testEmails[1], password: 'Password123!', roles: [ROLES.EMPLOYEE] }),
      User.create({ email: testEmails[2], password: 'Password123!', roles: [ROLES.IT_STAFF] }),
      User.create({ email: testEmails[3], password: 'Password123!', roles: [ROLES.IT_MANAGER] }),
      User.create({ email: testEmails[4], password: 'Password123!', roles: [ROLES.SECURITY_OFFICER] }),
      User.create({ email: testEmails[5], password: 'Password123!', roles: [ROLES.CAO] })
    ]);

    const [emp1Profile, emp2Profile] = await Promise.all([
      Employee.create({
        employeeNumber: 'IT-TEST-EMP-01',
        name: { first: 'Selam', last: 'Tadesse' },
        primaryPhone: '+251911000101',
        department: 'Creative & Design',
        branch: 'megenagna',
        user: emp1User._id
      }),
      Employee.create({
        employeeNumber: 'IT-TEST-EMP-02',
        name: { first: 'Dawit', last: 'Bekele' },
        primaryPhone: '+251911000102',
        department: 'Sales & Marketing',
        branch: 'mexico',
        user: emp2User._id
      })
    ]);

    const emp1Token = generateToken(emp1User._id);
    const emp2Token = generateToken(emp2User._id);
    const staffToken = generateToken(itStaffUser._id);
    const mgrToken = generateToken(itMgrUser._id);
    const secToken = generateToken(secUser._id);
    const caoToken = generateToken(caoUser._id);

    // ---------------------------------------------------------
    // 1. Self-Service Submission, Approval Gate & Isolation
    // ---------------------------------------------------------
    const newDevRes = await apiFetch('/api/it/requests', {
      method: 'POST',
      token: emp1Token,
      body: {
        category: 'hardware',
        subcategory: 'new_device',
        title: 'Design Workstation Laptop',
        description: 'Need replacement workstation for Illustrator & 3D rendering.',
        priority: 'high'
      }
    });
    assert.strictEqual(newDevRes.status, 201);
    const req1 = newDevRes.data.data;
    assert.ok(req1.requestNo.startsWith('IT-REQ-'));
    assert.strictEqual(req1.approvalRequired, true);
    assert.strictEqual(req1.approvalStatus, 'pending');
    assert.strictEqual(req1.department, 'Creative & Design');

    // Isolation: Employee 2 cannot read Employee 1's request
    const emp2Read = await apiFetch(`/api/it/requests/${req1._id}`, { token: emp2Token });
    assert.strictEqual(emp2Read.status, 403);

    // Approval gate: Cannot assign before approval
    const preApproveAssign = await apiFetch(`/api/it/requests/${req1._id}/assign`, {
      method: 'PATCH',
      token: mgrToken,
      body: { assignedToUserId: itStaffUser._id }
    });
    assert.strictEqual(preApproveAssign.status, 400);

    // IT Manager approves -> assigns -> IT Staff executes -> Waiting -> Completed
    const approveRes = await apiFetch(`/api/it/requests/${req1._id}/approval`, {
      method: 'PATCH',
      token: mgrToken,
      body: { action: 'approved', comment: 'Approved for design team upgrade' }
    });
    assert.strictEqual(approveRes.status, 200);
    assert.strictEqual(approveRes.data.data.status, 'approved');

    const assignRes = await apiFetch(`/api/it/requests/${req1._id}/assign`, {
      method: 'PATCH',
      token: mgrToken,
      body: { assignedToUserId: itStaffUser._id, note: 'Prepare MacBook/Dell setup' }
    });
    assert.strictEqual(assignRes.status, 200);
    assert.strictEqual(assignRes.data.data.status, 'assigned');

    const startRes = await apiFetch(`/api/it/requests/${req1._id}/status`, {
      method: 'PATCH',
      token: staffToken,
      body: { status: 'in_progress' }
    });
    assert.strictEqual(startRes.status, 200);

    const waitRes = await apiFetch(`/api/it/requests/${req1._id}/status`, {
      method: 'PATCH',
      token: staffToken,
      body: { status: 'waiting', waitingReason: 'waiting_on_parts', note: 'RAM stick ordered' }
    });
    assert.strictEqual(waitRes.status, 200);
    assert.strictEqual(waitRes.data.data.waitingReason, 'waiting_on_parts');

    // Internal vs Public Comments
    const internalComment = await apiFetch(`/api/it/requests/${req1._id}/comments`, {
      method: 'POST',
      token: staffToken,
      body: { body: 'Internal vendor PO check', isInternal: true }
    });
    assert.strictEqual(internalComment.status, 201);

    const publicComment = await apiFetch(`/api/it/requests/${req1._id}/comments`, {
      method: 'POST',
      token: staffToken,
      body: { body: 'Workstation ready for pickup at IT Desk', isInternal: false }
    });
    assert.strictEqual(publicComment.status, 201);

    const completeRes = await apiFetch(`/api/it/requests/${req1._id}/status`, {
      method: 'PATCH',
      token: staffToken,
      body: { status: 'completed', resolution: 'Configured Dell Precision with Adobe suite' }
    });
    assert.strictEqual(completeRes.status, 200);

    // Employee reads ticket: internal comment must be hidden
    const emp1View = await apiFetch(`/api/it/requests/${req1._id}`, { token: emp1Token });
    assert.strictEqual(emp1View.status, 200);
    assert.strictEqual(emp1View.data.data.comments.length, 1);
    assert.strictEqual(emp1View.data.data.comments[0].isInternal, false);

    // Employee verifies & closes
    const verifyRes = await apiFetch(`/api/it/requests/${req1._id}/verify`, {
      method: 'PATCH',
      token: emp1Token,
      body: { verified: true, feedback: 'Works great', closeImmediately: true }
    });
    assert.strictEqual(verifyRes.status, 200);
    assert.strictEqual(verifyRes.data.data.status, 'closed');
    console.log('✅ 1. Request submission, approval gate, internal comment privacy & verify/close lifecycle verified');

    // ---------------------------------------------------------
    // 2. Confidential Security Request Isolation & Audit Logs
    // ---------------------------------------------------------
    const secReqRes = await apiFetch('/api/it/requests', {
      method: 'POST',
      token: emp2Token,
      body: {
        category: 'security',
        subcategory: 'security_incident',
        title: 'Suspicious login attempt on ERP account',
        description: 'Received unknown MFA / login alerts at 02:00 AM.',
        priority: 'critical'
      }
    });
    assert.strictEqual(secReqRes.status, 201);
    const secReq = secReqRes.data.data;
    assert.strictEqual(secReq.isConfidential, true);
    assert.strictEqual(secReq.securityClassification, 'critical_incident');

    // Non-security IT staff and CAO must not see confidential security ticket
    const staffList = await apiFetch('/api/it/requests', { token: staffToken });
    assert.ok(!staffList.data.data.some((r) => r._id === secReq._id));

    const caoReadSec = await apiFetch(`/api/it/requests/${secReq._id}`, { token: caoToken });
    assert.strictEqual(caoReadSec.status, 403);

    // Security Officer CAN access, approve, and assign
    const secRead = await apiFetch(`/api/it/requests/${secReq._id}`, { token: secToken });
    assert.strictEqual(secRead.status, 200);

    const secApprove = await apiFetch(`/api/it/requests/${secReq._id}/approval`, {
      method: 'PATCH',
      token: secToken,
      body: { action: 'approved', comment: 'Approved for security investigation' }
    });
    assert.strictEqual(secApprove.status, 200);

    const secAssign = await apiFetch(`/api/it/requests/${secReq._id}/assign`, {
      method: 'PATCH',
      token: secToken,
      body: { assignedToUserId: secUser._id }
    });
    assert.strictEqual(secAssign.status, 200);

    // Audit log confidentiality check
    const caoAudit = await apiFetch('/api/it/audit-logs', { token: caoToken });
    assert.strictEqual(caoAudit.status, 200);
    assert.ok(!caoAudit.data.data.some((l) => l.isSecuritySensitive === true));

    const secAudit = await apiFetch('/api/it/audit-logs', { token: secToken });
    assert.strictEqual(secAudit.status, 200);
    assert.ok(secAudit.data.data.some((l) => l.entityCode === secReq.requestNo && l.isSecuritySensitive));
    console.log('✅ 2. Confidential security ticket isolation & audit log scoping verified');

    // ---------------------------------------------------------
    // 3. IT Asset Lifecycle, Maintenance & Request Auto-Sync
    // ---------------------------------------------------------
    const createAssetRes = await apiFetch('/api/it/assets', {
      method: 'POST',
      token: staffToken,
      body: {
        name: 'MacBook Pro 14 M3',
        assetType: 'laptop',
        brand: 'Apple',
        model: 'MBP14-M3',
        serialNumber: 'SN-MBP-ITTEST-01',
        condition: 'new',
        warranty: {
          provider: 'AppleCare',
          endDate: new Date(Date.now() + 10 * 86400_000).toISOString()
        }
      }
    });
    assert.strictEqual(createAssetRes.status, 201);
    const asset = createAssetRes.data.data;
    assert.ok(asset.assetTag.startsWith('IT-AST-'));
    assert.strictEqual(asset.status, 'in_stock');

    // Assign to Employee 1
    const assignAsset = await apiFetch(`/api/it/assets/${asset._id}/transfer`, {
      method: 'POST',
      token: staffToken,
      body: {
        action: 'assigned',
        toEmployeeId: emp1Profile._id,
        notes: 'Issued to designer'
      }
    });
    assert.strictEqual(assignAsset.status, 200);
    assert.strictEqual(assignAsset.data.data.status, 'in_use');
    assert.strictEqual(assignAsset.data.data.assignedDepartment, 'Creative & Design');

    // Employee 1 sees their own assigned asset; Employee 2 does not
    const emp1Assets = await apiFetch('/api/it/assets', { token: emp1Token });
    assert.strictEqual(emp1Assets.data.data.length, 1);
    const emp2Assets = await apiFetch('/api/it/assets', { token: emp2Token });
    assert.strictEqual(emp2Assets.data.data.length, 0);

    // Log Maintenance (in_progress -> asset becomes maintenance; completed -> restores in_use)
    const maintRes = await apiFetch('/api/it/maintenance', {
      method: 'POST',
      token: staffToken,
      body: {
        assetId: asset._id,
        maintenanceType: 'regular_checkup',
        summary: 'Battery & SSD diagnostic',
        status: 'in_progress',
        nextCheckupDate: new Date(Date.now() + 5 * 86400_000).toISOString()
      }
    });
    assert.strictEqual(maintRes.status, 201);

    let assetCheck = await apiFetch(`/api/it/assets/${asset._id}`, { token: staffToken });
    assert.strictEqual(assetCheck.data.data.status, 'maintenance');

    const maintDone = await apiFetch(`/api/it/maintenance/${maintRes.data.data._id}`, {
      method: 'PATCH',
      token: staffToken,
      body: { status: 'completed', workPerformed: 'Passed diagnostics' }
    });
    assert.strictEqual(maintDone.status, 200);

    assetCheck = await apiFetch(`/api/it/assets/${asset._id}`, { token: staffToken });
    assert.strictEqual(assetCheck.data.data.status, 'in_use');

    // Transfer via completed ITServiceRequest auto-sync
    const transferReqRes = await apiFetch('/api/it/requests', {
      method: 'POST',
      token: emp1Token,
      body: {
        category: 'hardware',
        subcategory: 'transfer',
        title: 'Transfer laptop to Marketing',
        description: 'Handing over MacBook Pro to Dawit in Marketing.',
        assetId: asset._id,
        targetEmployeeId: emp2Profile._id
      }
    });
    assert.strictEqual(transferReqRes.status, 201);
    const trReqId = transferReqRes.data.data._id;

    await apiFetch(`/api/it/requests/${trReqId}/approval`, {
      method: 'PATCH',
      token: mgrToken,
      body: { action: 'approved' }
    });
    await apiFetch(`/api/it/requests/${trReqId}/assign`, {
      method: 'PATCH',
      token: mgrToken,
      body: { assignedToUserId: itStaffUser._id }
    });
    await apiFetch(`/api/it/requests/${trReqId}/status`, {
      method: 'PATCH',
      token: staffToken,
      body: { status: 'completed', resolution: 'Transferred and verified serial number' }
    });

    assetCheck = await apiFetch(`/api/it/assets/${asset._id}`, { token: staffToken });
    assert.strictEqual(String(assetCheck.data.data.assignedToEmployeeId._id), String(emp2Profile._id));
    assert.strictEqual(assetCheck.data.data.assignedDepartment, 'Sales & Marketing');
    assert.strictEqual(assetCheck.data.data.assignmentHistory.length, 2);

    // Dispose asset (only approvers allowed; staff forbidden)
    const staffDispose = await apiFetch(`/api/it/assets/${asset._id}/dispose`, {
      method: 'POST',
      token: staffToken,
      body: { method: 'scrapped', reason: 'Unauthorized attempt' }
    });
    assert.strictEqual(staffDispose.status, 403);

    const mgrDispose = await apiFetch(`/api/it/assets/${asset._id}/dispose`, {
      method: 'POST',
      token: mgrToken,
      body: { method: 'scrapped', reason: 'End of life after liquid spill' }
    });
    assert.strictEqual(mgrDispose.status, 200);
    assert.strictEqual(mgrDispose.data.data.status, 'disposed');
    console.log('✅ 3. IT asset lifecycle, maintenance status sync, request transfer sync & disposal verified');

    // ---------------------------------------------------------
    // 4. Dashboard KPIs, Notifications & Unified Calendar Projection
    // ---------------------------------------------------------
    // Register an active asset with warranty expiring within 10 days
    const activeWarrantyAsset = await apiFetch('/api/it/assets', {
      method: 'POST',
      token: staffToken,
      body: {
        name: 'APC Smart-UPS 1500VA',
        assetType: 'ups',
        serialNumber: 'SN-UPS-ITTEST-02',
        warranty: {
          provider: 'APC',
          endDate: new Date(Date.now() + 10 * 86400_000).toISOString()
        }
      }
    });
    assert.strictEqual(activeWarrantyAsset.status, 201);

    const dashRes = await apiFetch('/api/it/dashboard', { token: mgrToken });
    assert.strictEqual(dashRes.status, 200);
    assert.ok(dashRes.data.data.summary.completedRequests >= 2);
    assert.ok(dashRes.data.data.summary.expiringWarranties >= 1);
    assert.ok(dashRes.data.data.breakdowns.byCategory.length >= 2);

    const emp1Notifs = await apiFetch('/api/communication/notifications?category=it', {
      token: emp1Token
    });
    assert.strictEqual(emp1Notifs.status, 200);
    assert.ok(emp1Notifs.data.data.length >= 1, 'IT workflow must emit in-app notifications');

    const calStart = new Date(Date.now() - 86400_000).toISOString();
    const calEnd = new Date(Date.now() + 14 * 86400_000).toISOString();
    const calRes = await apiFetch(
      `/api/communication/calendar?start=${encodeURIComponent(calStart)}&end=${encodeURIComponent(calEnd)}&sources=operations`,
      { token: mgrToken }
    );
    assert.strictEqual(calRes.status, 200);
    assert.ok(
      calRes.data.data.some((it) => it.source === 'ITServiceRequest'),
      'Open IT SLA deadline must project onto Unified Calendar'
    );
    assert.ok(
      calRes.data.data.some((it) => it.source === 'ITAssetMaintenance'),
      'ITAssetMaintenance nextCheckupDate must project onto Unified Calendar'
    );
    console.log('✅ 4. IT Dashboard KPIs, in-app notifications & Unified Calendar projections verified');

    console.log('\n🎉 ALL IT DEPARTMENT E2E API INTEGRATION TESTS PASSED SUCCESSFULLY!');
  } finally {
    await cleanup();
    server.close();
    await mongoose.disconnect();
  }
}

runTests().catch((err) => {
  console.error('❌ IT E2E API tests failed:', err);
  process.exit(1);
});
