import assert from 'assert';
import mongoose from 'mongoose';
import ITServiceRequest from '../models/ITServiceRequest.js';
import ITAsset from '../models/ITAsset.js';
import ITAssetMaintenance from '../models/ITAssetMaintenance.js';
import ITAuditLog from '../models/ITAuditLog.js';
import Notification from '../models/Notification.js';
import User from '../models/User.js';
import {
  IT_CATEGORY_ENUM,
  IT_SUBCATEGORIES_BY_CATEGORY,
  IT_SUBCATEGORY_ENUM,
  IT_APPROVAL_REQUIRED_SUBCATEGORIES,
  IT_CONFIDENTIAL_SUBCATEGORIES,
  isValidITCategorySubcategory
} from '../constants/itEnums.js';
import {
  ROLES,
  ACTIVE_ROLES,
  ALL_ROLES,
  IT_TEAM_ROLES,
  IT_APPROVER_ROLES,
  IT_SECURITY_ROLES,
  getAllowedRegistrationRoles
} from '../constants/roles.js';
import { sanitizeUploadCategory } from '../middleware/uploadMiddleware.js';

async function runTests() {
  console.log('🧪 Running IT Department Phase 1 Unit Tests...\n');

  const userA = new mongoose.Types.ObjectId();
  const userB = new mongoose.Types.ObjectId();
  const empA = new mongoose.Types.ObjectId();
  const empB = new mongoose.Types.ObjectId();

  // 1. Validate all 30 category/subcategory pairs
  assert.strictEqual(IT_CATEGORY_ENUM.length, 3);
  assert.strictEqual(IT_SUBCATEGORY_ENUM.length, 30);

  for (const [category, subs] of Object.entries(IT_SUBCATEGORIES_BY_CATEGORY)) {
    assert.strictEqual(subs.length, 10, `Expected 10 subcategories for ${category}`);
    for (const subcategory of subs) {
      assert.strictEqual(isValidITCategorySubcategory(category, subcategory), true);
      const reqDoc = new ITServiceRequest({
        requestNo: `IT-REQ-2026-${category.toUpperCase()}-${subcategory.toUpperCase()}`,
        category,
        subcategory,
        title: `Test ${subcategory} request`,
        description: 'Testing category/subcategory pair validation.',
        requestedByUserId: userA,
        requestedByEmployeeId: empA,
        department: 'IT & Systems Control',
        createdBy: userA
      });
      await reqDoc.validate();
    }
  }

  // Reject mismatched category/subcategory pair
  const mismatchedReq = new ITServiceRequest({
    requestNo: 'IT-REQ-2026-BAD1',
    category: 'hardware',
    subcategory: 'firewall',
    title: 'Mismatched pair',
    description: 'Should fail validation',
    requestedByUserId: userA,
    department: 'Design',
    createdBy: userA
  });
  await assert.rejects(() => mismatchedReq.validate(), /does not belong to the selected category/);

  // Reject invalid status or priority
  const badStatusReq = new ITServiceRequest({
    requestNo: 'IT-REQ-2026-BAD2',
    category: 'software',
    subcategory: 'bug_fixing',
    title: 'Invalid status',
    description: 'Should fail validation',
    status: 'approved_or_rejected',
    requestedByUserId: userA,
    department: 'Operations',
    createdBy: userA
  });
  await assert.rejects(() => badStatusReq.validate(), /is not a valid enum value/);

  assert.ok(IT_APPROVAL_REQUIRED_SUBCATEGORIES.has('new_device'));
  assert.ok(!IT_APPROVAL_REQUIRED_SUBCATEGORIES.has('bug_fixing'));
  assert.ok(IT_CONFIDENTIAL_SUBCATEGORIES.has('security_incident'));
  assert.ok(!IT_CONFIDENTIAL_SUBCATEGORIES.has('maintenance'));
  console.log('✅ ITServiceRequest schema & all 30 category/subcategory pairs validated');

  // 2. ITAsset schema & assignmentHistory subdocument validation
  const asset = new ITAsset({
    assetTag: 'IT-AST-0001',
    name: 'Dell Latitude 5540',
    assetType: 'laptop',
    brand: 'Dell',
    model: 'Latitude 5540',
    serialNumber: 'SN-DELL-5540-001',
    status: 'in_use',
    condition: 'good',
    assignedToEmployeeId: empA,
    assignedDepartment: 'Creative & Design',
    specifications: {
      cpu: 'Intel Core i7',
      ram: '16GB',
      storage: '512GB SSD',
      operatingSystem: 'Ubuntu 24.04'
    },
    assignmentHistory: [
      {
        action: 'assigned',
        toEmployeeId: empA,
        toDepartment: 'Creative & Design',
        conditionAtHandover: 'new',
        performedBy: userB,
        notes: 'Initial issue'
      },
      {
        action: 'transferred',
        fromEmployeeId: empA,
        toEmployeeId: empB,
        fromDepartment: 'Creative & Design',
        toDepartment: 'Marketing',
        conditionAtHandover: 'good',
        performedBy: userB
      }
    ],
    createdBy: userB
  });
  await asset.validate();
  assert.strictEqual(asset.assignmentHistory.length, 2);

  const badAsset = new ITAsset({
    assetTag: 'IT-AST-BAD',
    name: 'Bad Asset',
    assetType: 'spaceship',
    createdBy: userB
  });
  await assert.rejects(() => badAsset.validate(), /is not a valid enum value/);
  console.log('✅ ITAsset schema & assignmentHistory validated');

  // 3. ITAssetMaintenance schema validation
  const maint = new ITAssetMaintenance({
    maintenanceNo: 'IT-MNT-2026-0001',
    assetId: asset._id,
    maintenanceType: 'regular_checkup',
    summary: 'Quarterly BIOS, thermal, and SSD health checkup',
    cost: 0,
    scheduledDate: new Date('2026-12-30T09:00:00Z'),
    nextCheckupDate: new Date('2027-03-30T09:00:00Z'),
    status: 'scheduled',
    createdBy: userB
  });
  await maint.validate();
  console.log('✅ ITAssetMaintenance schema validated');

  // 4. ITAuditLog schema validation
  const auditLog = new ITAuditLog({
    entityType: 'ITServiceRequest',
    entityId: new mongoose.Types.ObjectId(),
    entityCode: 'IT-REQ-2026-0001',
    action: 'security_incident_logged',
    actorId: userA,
    isSecuritySensitive: true,
    summary: 'Logged restricted security incident'
  });
  await auditLog.validate();

  const badAudit = new ITAuditLog({
    entityType: 'UnknownModel',
    entityId: new mongoose.Types.ObjectId(),
    action: 'test',
    actorId: userA
  });
  await assert.rejects(() => badAudit.validate(), /is not a valid enum value/);
  console.log('✅ ITAuditLog schema validated');

  // 5. Shared Upload & Notification allowlists
  assert.strictEqual(sanitizeUploadCategory('it'), 'it');
  assert.strictEqual(sanitizeUploadCategory('IT'), 'it');
  assert.strictEqual(sanitizeUploadCategory('../it'), null);

  const itNotification = new Notification({
    recipient: userA,
    category: 'it',
    priority: 'high',
    title: 'IT Request Assigned',
    message: 'Your request IT-REQ-2026-0001 has been assigned.',
    targetPath: '/it'
  });
  await itNotification.validate();
  console.log('✅ Upload category allowlist & Notification IT category validated');

  // 6. RBAC roles & hierarchical registration permissions
  assert.ok(ACTIVE_ROLES.includes(ROLES.IT_MANAGER));
  assert.ok(ACTIVE_ROLES.includes(ROLES.IT_STAFF));
  assert.ok(ACTIVE_ROLES.includes(ROLES.SECURITY_OFFICER));
  assert.ok(ALL_ROLES.includes(ROLES.IT_MANAGER));
  assert.ok(IT_TEAM_ROLES.includes(ROLES.IT_STAFF));
  assert.ok(IT_APPROVER_ROLES.includes(ROLES.IT_MANAGER));
  assert.ok(IT_SECURITY_ROLES.includes(ROLES.SECURITY_OFFICER));
  assert.ok(!IT_SECURITY_ROLES.includes(ROLES.IT_STAFF));

  const ceoAllowed = getAllowedRegistrationRoles([ROLES.CEO]);
  const caoAllowed = getAllowedRegistrationRoles([ROLES.CAO]);
  for (const r of [ROLES.IT_MANAGER, ROLES.IT_STAFF, ROLES.SECURITY_OFFICER]) {
    assert.ok(ceoAllowed.includes(r), `CEO must be allowed to register ${r}`);
    assert.ok(caoAllowed.includes(r), `CAO must be allowed to register ${r}`);
  }

  const itUser = new User({
    email: 'it.lead@vectoradvert.com',
    password: 'Password123!',
    roles: [ROLES.IT_MANAGER]
  });
  await itUser.validate();
  console.log('✅ IT RBAC roles & User schema validation verified');

  console.log('\n🎉 ALL IT PHASE 1 UNIT TESTS PASSED SUCCESSFULLY!');
}

runTests().catch((err) => {
  console.error('❌ IT Phase 1 unit tests failed:', err);
  process.exit(1);
});
