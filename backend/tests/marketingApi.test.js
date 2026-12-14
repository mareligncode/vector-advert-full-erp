import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import assert from 'node:assert/strict';
import marketingRoutes from '../routes/marketingRoutes.js';
import User from '../models/User.js';
import Employee from '../models/Employee.js';
import MarketingPlan from '../models/MarketingPlan.js';
import MarketingActivity from '../models/MarketingActivity.js';
import MarketingActivityApprovalRequest from '../models/MarketingActivityApprovalRequest.js';
import MarketingActivityReport from '../models/MarketingActivityReport.js';
import MarketResearch from '../models/MarketResearch.js';
import MarketingProposal from '../models/MarketingProposal.js';
import MarketingKPITracker from '../models/MarketingKPITracker.js';
import MarketingBudgetRequest from '../models/MarketingBudgetRequest.js';
import MarketingProductSnapshot from '../models/MarketingProductSnapshot.js';
import Tender from '../models/Tender.js';
import TenderCPORecord from '../models/TenderCPORecord.js';
import { ROLES } from '../constants/roles.js';
import { generateToken } from '../middleware/authMiddleware.js';

const PORT = 5097;
const BASE_URL = `http://localhost:${PORT}/api/marketing`;

async function request(path, { method = 'GET', token, body } = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {})
  });
  const data = await res.json();
  return { status: res.status, data };
}

async function createTestActor(role, idx) {
  const user = await User.create({
    email: `mkt_test_${role}_${idx}_${Date.now()}@vector.test`,
    password: 'TestPassword123!',
    roles: [role],
    accountStatus: 'active'
  });
  const employee = await Employee.create({
    user: user._id,
    employeeNumber: `EMP-MKT-TEST-${idx}-${Date.now()}`,
    name: { first: 'Test', last: role.toUpperCase() },
    email: user.email,
    primaryPhone: `+25191100000${idx}`,
    department: 'Sales & Marketing',
    jobTitle: role
  });
  return { user, employee, token: generateToken(user._id) };
}

async function runTests() {
  console.log('Starting Marketing Backend Integration Tests...');

  const mongoURI = 'mongodb://127.0.0.1:27017/vector_advert_marketing_test';
  await mongoose.connect(mongoURI);
  await mongoose.connection.dropDatabase();

  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use('/api/marketing', marketingRoutes);

  const server = app.listen(PORT);

  try {
    const coo = await createTestActor(ROLES.COO, 1);
    const cao = await createTestActor(ROLES.CAO, 2);
    const mktHead = await createTestActor(ROLES.MARKETING_HEAD, 3);
    const mktStaff = await createTestActor(ROLES.MARKETING_STAFF, 4);

    // 1. RBAC: CAO must NEVER access Marketing
    const caoRes = await request('/dashboard', { token: cao.token });
    assert.equal(caoRes.status, 403, 'CAO must be forbidden from marketing dashboard');

    // 2. MarketingPlan: Head creates, Staff cannot create, COO approves
    const staffPlanAttempt = await request('/plans', {
      method: 'POST',
      token: mktStaff.token,
      body: { planType: 'digital', periodType: 'monthly', budget: 10000 }
    });
    assert.equal(staffPlanAttempt.status, 403, 'Marketing staff cannot create MarketingPlan');

    const planRes = await request('/plans', {
      method: 'POST',
      token: mktHead.token,
      body: {
        planType: 'digital',
        periodType: 'monthly',
        budget: 50000,
        priority: 'high',
        goal: [
          {
            goalNumber: 1,
            title: 'Increase Social Leads',
            mainTasks: [
              {
                taskNumber: 1,
                title: 'Run Meta Ads',
                subtasks: [{ title: 'Design creatives', status: 'pending' }]
              }
            ]
          }
        ],
        kpi: [{ name: 'Leads', measurementUnit: 'count', targetNumber: 200, performanceRating: 4 }]
      }
    });
    assert.equal(planRes.status, 201);
    const planId = planRes.data.data._id;
    assert.ok(planRes.data.data.planNumber.startsWith('MKT-PLN-'));

    // Request approval (Marketing Head)
    const reqPlanApp = await request(`/plans/${planId}/approval`, {
      method: 'POST',
      token: mktHead.token,
      body: { action: 'requested', comment: 'Ready for COO review' }
    });
    assert.equal(reqPlanApp.status, 200);
    assert.equal(reqPlanApp.data.data.approvalStatus, 'requested');

    // Marketing Head cannot approve their own MarketingPlan (COO/CEO only)
    const headApproveAttempt = await request(`/plans/${planId}/approval`, {
      method: 'POST',
      token: mktHead.token,
      body: { action: 'approved' }
    });
    assert.equal(headApproveAttempt.status, 403);

    // COO approves MarketingPlan
    const cooApprove = await request(`/plans/${planId}/approval`, {
      method: 'POST',
      token: coo.token,
      body: { action: 'approved', comment: 'Approved by COO' }
    });
    assert.equal(cooApprove.status, 200);
    assert.equal(cooApprove.data.data.approvalStatus, 'approved');
    assert.equal(String(cooApprove.data.data.planApproval.approvedBy), String(coo.employee._id));

    // Plan ChatComment add & edit
    const planComment = await request(`/plans/${planId}/comments`, {
      method: 'POST',
      token: mktStaff.token,
      body: { message: 'Initial plan note' }
    });
    assert.equal(planComment.status, 201);
    const commentId = planComment.data.data._id;

    const editComment = await request(`/plans/${planId}/comments/${commentId}`, {
      method: 'PATCH',
      token: mktStaff.token,
      body: { message: 'Edited plan note' }
    });
    assert.equal(editComment.status, 200);
    assert.equal(editComment.data.data.isEdited, true);

    // 3. MarketingActivity
    const actRes = await request('/activities', {
      method: 'POST',
      token: mktStaff.token,
      body: {
        planID: planId,
        planType: 'monthly',
        channelType: 'digital',
        taskDetail: 'Launch campaign ad set',
        assignedTo: [mktStaff.employee._id]
      }
    });
    assert.equal(actRes.status, 201);
    const activityId = actRes.data.data._id;

    // 4. MarketingActivityApprovalRequest (Staff requests, Marketing Head approves)
    const aprRes = await request('/activity-approvals', {
      method: 'POST',
      token: mktStaff.token,
      body: {
        planID: planId,
        activityID: activityId,
        planType: 'monthly',
        channelType: 'digital',
        activityNumber: actRes.data.data.activityNumber,
        taskDetail: 'Need approval for ad spend'
      }
    });
    assert.equal(aprRes.status, 201);
    const aprId = aprRes.data.data._id;

    const headReview = await request(`/activity-approvals/${aprId}/review`, {
      method: 'POST',
      token: mktHead.token,
      body: { action: 'approved', comment: 'Go ahead' }
    });
    assert.equal(headReview.status, 200);
    assert.equal(headReview.data.data.approvalStatus, 'approved');

    // 5. MarketingActivityReport
    const rptRes = await request('/reports', {
      method: 'POST',
      token: mktStaff.token,
      body: {
        planID: planId,
        activityID: activityId,
        channelType: 'digital',
        timeSpentHours: 6,
        costBirr: 1500,
        kpi: [{ measurementUnit: 'clicks', targetNumber: 1000, achievedPercentage: 85, amountBirr: 1500 }]
      }
    });
    assert.equal(rptRes.status, 201);

    // 6. MarketResearch & MarketingProposal
    const resResearch = await request('/research', {
      method: 'POST',
      token: mktStaff.token,
      body: { title: 'Competitor Billboard Pricing', researchType: 'Pricing', costBirr: 500 }
    });
    assert.equal(resResearch.status, 201);

    const resProposal = await request('/proposals', {
      method: 'POST',
      token: mktStaff.token,
      body: { title: 'Q1 Trade Fair Sponsorship', proposalType: 'Event' }
    });
    assert.equal(resProposal.status, 201);

    // 7. MarketingKPITracker (auto varianceValue)
    const kpiRes = await request('/kpi-trackers', {
      method: 'POST',
      token: mktStaff.token,
      body: {
        planID: planId,
        planType: 'monthly',
        mainTask: 'Lead Generation',
        plannedValue: 100,
        actualValue: 125,
        activityStatus: 'very_good'
      }
    });
    assert.equal(kpiRes.status, 201);
    assert.equal(kpiRes.data.data.varianceValue, 25);

    // 8. MarketingBudgetRequest (auto subTotalBirr & grandTotalBirr)
    const bdgRes = await request('/budget-requests', {
      method: 'POST',
      token: mktStaff.token,
      body: {
        title: 'Flyer Printing Budget',
        vatBirr: 300,
        items: [
          { itemNumber: '1', itemName: 'A4 Flyers', unitLabel: 'pcs', quantity: 1000, unitPriceBirr: 2 }
        ]
      }
    });
    assert.equal(bdgRes.status, 201);
    assert.equal(bdgRes.data.data.subTotalBirr, 2000);
    assert.equal(bdgRes.data.data.grandTotalBirr, 2300);

    // 9. MarketingProductSnapshot
    const snapRes = await request('/product-snapshots', {
      method: 'POST',
      token: mktStaff.token,
      body: {
        productCode: 'PRD-001',
        productName: 'Roll-Up Banner',
        stockQuantity: 50,
        availableStockQuantity: 42,
        unitPriceWithVAT: 4500
      }
    });
    assert.equal(snapRes.status, 201);

    // 10. Tender & 11. TenderCPORecord
    const tenderRes = await request('/tenders', {
      method: 'POST',
      token: mktStaff.token,
      body: {
        title: 'Ministry Signage Tender',
        organizationName: 'Ministry of Innovation',
        cpoAmountBirr: 25000,
        estimatedValueBirr: 500000
      }
    });
    assert.equal(tenderRes.status, 201);
    const tenderId = tenderRes.data.data._id;

    const cpoRes = await request('/cpo-records', {
      method: 'POST',
      token: mktStaff.token,
      body: {
        tenderID: tenderId,
        cpoNumber: 'CPO-998877',
        cpoAmountBirr: 25000,
        bankName: 'Commercial Bank of Ethiopia'
      }
    });
    assert.equal(cpoRes.status, 201);

    // 12. Dashboard summary counts
    const dashRes = await request('/dashboard', { token: coo.token });
    assert.equal(dashRes.status, 200);
    assert.equal(dashRes.data.data.plans.total, 1);
    assert.equal(dashRes.data.data.plans.approved, 1);
    assert.equal(dashRes.data.data.tenders.total, 1);
    assert.equal(dashRes.data.data.cpoRecords.total, 1);

    // Verify all 11 model classes are usable
    assert.ok(MarketingPlan && MarketingActivity && MarketingActivityApprovalRequest);
    assert.ok(MarketingActivityReport && MarketResearch && MarketingProposal);
    assert.ok(MarketingKPITracker && MarketingBudgetRequest && MarketingProductSnapshot);
    assert.ok(Tender && TenderCPORecord);

    console.log('All Marketing Backend Integration Tests PASSED!');
  } finally {
    server.close();
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
}

runTests().catch((err) => {
  console.error('Marketing API test failed:', err);
  process.exit(1);
});
