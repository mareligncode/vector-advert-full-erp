import assert from 'node:assert/strict';
import express from 'express';
import marketingRoutes, {
  MARKETING_ACCESS_ROLES,
  MARKETING_LEAD_ROLES,
  MARKETING_EXECUTIVE_APPROVERS
} from '../routes/marketingRoutes.js';
import { ROLES } from '../constants/roles.js';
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
import {
  applyApprovalAction,
  isMarketingLeadUser,
  computePlanAchievementSummary,
  normalizePlanKpiPercentages
} from '../controllers/marketingHelpers.js';
import {
  normalizeReportKpis,
  deriveKpiActivityStatus
} from '../controllers/marketingKpiSync.js';

function runUnitTests() {
  console.log('Running Marketing Backend Unit & Schema Tests...');

  // 1. Verify CAO is NEVER in any Marketing role group
  assert.equal(MARKETING_ACCESS_ROLES.includes(ROLES.CAO), false, 'CAO must not be in MARKETING_ACCESS_ROLES');
  assert.equal(MARKETING_LEAD_ROLES.includes(ROLES.CAO), false, 'CAO must not be in MARKETING_LEAD_ROLES');
  assert.equal(
    MARKETING_EXECUTIVE_APPROVERS.includes(ROLES.CAO),
    false,
    'CAO must not be in MARKETING_EXECUTIVE_APPROVERS'
  );
  assert.ok(MARKETING_ACCESS_ROLES.includes(ROLES.CEO));
  assert.ok(MARKETING_ACCESS_ROLES.includes(ROLES.COO));
  assert.ok(MARKETING_ACCESS_ROLES.includes(ROLES.MARKETING_HEAD));
  assert.ok(MARKETING_ACCESS_ROLES.includes(ROLES.MARKETING_STAFF));

  // 2. Verify MarketingPlan schema validation & nested structure
  const plan = new MarketingPlan({
    planNumber: 'MKT-PLN-2026-0001',
    planID: 'MKT-PLN-2026-0001',
    planType: 'digital',
    periodType: 'monthly',
    budget: 25000,
    priority: 'high',
    goal: [
      {
        goalNumber: 1,
        title: 'Grow Brand Reach',
        mainTasks: [
          {
            taskNumber: 1,
            title: 'Social Media Ads',
            subtasks: [{ title: 'Create Video Reel', status: 'pending' }]
          }
        ]
      }
    ],
    kpi: [{ name: 'Impressions', measurementUnit: 'views', performanceRating: 4, targetNumber: 10000 }]
  });
  assert.equal(plan.validateSync(), undefined);
  assert.equal(plan.approvalStatus, 'not_requested');
  assert.equal(plan.status, 'draft');
  assert.equal(plan.isDeleted, false);

  // 3. Verify applyApprovalAction on MarketingPlan
  const { error: reqErr } = applyApprovalAction({
    doc: plan,
    action: 'requested',
    comment: 'Please review',
    isPlan: true
  });
  assert.equal(reqErr, null);
  assert.equal(plan.approvalStatus, 'requested');
  assert.equal(plan.planApproval.approvalHistory.length, 1);

  const { error: appErr } = applyApprovalAction({
    doc: plan,
    action: 'approved',
    comment: 'Approved by COO',
    isPlan: true
  });
  assert.equal(appErr, null);
  assert.equal(plan.approvalStatus, 'approved');
  assert.equal(plan.status, 'started');
  assert.equal(plan.planApproval.approvalHistory.length, 2);

  // 4. Verify MarketingActivity, ApprovalRequest, Report, Research, Proposal
  const act = new MarketingActivity({
    planID: plan._id,
    planKpiId: plan.kpi[0]._id,
    planType: 'weekly',
    channelType: 'physical',
    taskDetail: 'Distribute flyers'
  });
  assert.equal(act.validateSync(), undefined);
  assert.equal(
    new MarketingActivityApprovalRequest({ activityNumber: 'MKT-ACT-2026-0001', taskDetail: 'Ad boost' }).validateSync(),
    undefined
  );
  const report = new MarketingActivityReport({
    planID: plan._id,
    activityID: act._id,
    channelType: 'physical',
    timeSpentHours: 4,
    costBirr: 800,
    kpi: [
      {
        planKpiId: plan.kpi[0]._id,
        kpiName: 'Impressions',
        measurementUnit: 'flyers',
        targetNumber: 500,
        actualValue: 450,
        achievedPercentage: 90,
        amountBirr: 800
      }
    ]
  });
  assert.equal(report.validateSync(), undefined);
  assert.equal(new MarketResearch({ title: 'Competitor Audit' }).validateSync(), undefined);
  assert.equal(new MarketingProposal({ title: 'Expo Sponsorship' }).validateSync(), undefined);

  // 5. Verify MarketingKPITracker schema & achievement helpers
  const tracker = new MarketingKPITracker({
    planID: plan._id,
    planKpiId: plan.kpi[0]._id,
    activityID: act._id,
    reportID: report._id,
    sourceType: 'activity_report',
    kpiName: 'Impressions',
    measurementUnit: 'views',
    planType: 'monthly',
    mainTask: 'Leads',
    plannedValue: 100,
    actualValue: 120,
    revenueGenerated: 5000,
    activityStatus: 'very_good'
  });
  assert.equal(tracker.validateSync(), undefined);

  const normalizedRptKpis = normalizeReportKpis([
    { measurementUnit: 'leads', targetNumber: 100, actualValue: 75, amountBirr: 2000 },
    { measurementUnit: 'calls', targetNumber: 50, achievedPercentage: 80, amountBirr: 500 }
  ]);
  assert.equal(normalizedRptKpis[0].achievedPercentage, 75);
  assert.equal(normalizedRptKpis[1].actualValue, 40);
  assert.equal(deriveKpiActivityStatus(105), 'excellent');
  assert.equal(deriveKpiActivityStatus(85), 'very_good');
  assert.equal(deriveKpiActivityStatus(65), 'good');
  assert.equal(deriveKpiActivityStatus(45), 'fair');
  assert.equal(deriveKpiActivityStatus(20), 'poor');

  const normalizedKpis = normalizePlanKpiPercentages([
    { name: 'Impressions', targetNumber: 1000, actualNumber: 750, revenueGenerated: 4000 }
  ]);
  assert.equal(normalizedKpis[0].planAchieved, 75);

  const planSummary = computePlanAchievementSummary({
    kpi: normalizedKpis,
    goal: [{ mainTasks: [{ subtasks: [{ status: 'completed' }, { status: 'pending' }] }] }]
  });
  assert.equal(planSummary.kpiAchievedPct, 75);
  assert.equal(planSummary.taskCompletionPct, 50);
  assert.equal(planSummary.overallAchievedPct, 62.5);
  assert.equal(planSummary.revenueTotal, 4000);

  // 6. Verify MarketingBudgetRequest schema
  const budgetReq = new MarketingBudgetRequest({
    title: 'Print Campaign',
    vatBirr: 150,
    items: [{ itemNumber: '1', itemName: 'Banners', unitLabel: 'pcs', quantity: 10, unitPriceBirr: 100 }]
  });
  assert.equal(budgetReq.validateSync(), undefined);

  // 7. Verify MarketingProductSnapshot, Tender, TenderCPORecord
  assert.equal(
    new MarketingProductSnapshot({
      productCode: 'PRD-10',
      productName: 'Acrylic Sign',
      stockQuantity: 20,
      availableStockQuantity: 15,
      unitPriceWithVAT: 1200
    }).validateSync(),
    undefined
  );

  const tender = new Tender({
    title: 'University Signage',
    organizationName: 'AAU',
    cpoAmountBirr: 15000
  });
  assert.equal(tender.validateSync(), undefined);

  assert.equal(
    new TenderCPORecord({
      tenderID: tender._id,
      cpoNumber: 'CPO-1001',
      cpoAmountBirr: 15000,
      bankName: 'CBE'
    }).validateSync(),
    undefined
  );

  // 8. Verify Evidence table linkage on all attachment/note Marketing models
  const evidenceModels = [
    MarketingPlan,
    MarketingActivity,
    MarketingActivityApprovalRequest,
    MarketingActivityReport,
    MarketResearch,
    MarketingProposal,
    MarketingBudgetRequest,
    Tender
  ];
  for (const Model of evidenceModels) {
    assert.ok(Model.schema.path('evidenceId'), `${Model.modelName} must have evidenceId ref to Evidence`);
    assert.equal(Model.schema.path('evidenceId').options.ref, 'Evidence');
  }

  // 9. Verify router mounts cleanly on Express
  const app = express();
  app.use('/api/marketing', marketingRoutes);
  assert.ok(app);

  // 10. Verify isMarketingLeadUser handles roles array, role fallback, and casing
  assert.equal(isMarketingLeadUser({ roles: [ROLES.MARKETING_HEAD] }), true);
  assert.equal(isMarketingLeadUser({ roles: ['COO'] }), true);
  assert.equal(isMarketingLeadUser({ role: 'marketinghead' }), true);
  assert.equal(isMarketingLeadUser({ roles: [ROLES.MARKETING_STAFF] }), false);
  assert.equal(isMarketingLeadUser({ roles: [ROLES.CAO] }), false);

  // 11. Verify KPI manual create/update routes guard against marketingstaff
  const kpiBaseLayer = marketingRoutes.stack.find((l) => l.route?.path === '/kpi-trackers');
  const kpiItemLayer = marketingRoutes.stack.find((l) => l.route?.path === '/kpi-trackers/:id');
  const postHandlers = kpiBaseLayer?.route?.stack.filter((s) => s.method === 'post') || [];
  const putHandlers = kpiItemLayer?.route?.stack.filter((s) => s.method === 'put') || [];
  assert.ok(postHandlers.length >= 2, 'POST /kpi-trackers must include role authorization middleware');
  assert.ok(putHandlers.length >= 2, 'PUT /kpi-trackers/:id must include role authorization middleware');

  let deniedStatus = null;
  postHandlers[0].handle(
    { user: { roles: [ROLES.MARKETING_STAFF] } },
    { status: (code) => ({ json: () => { deniedStatus = code; } }) },
    () => {}
  );
  assert.equal(deniedStatus, 403, 'marketingstaff must receive 403 on manual POST /kpi-trackers');

  console.log('All Marketing Backend Unit & Schema Tests PASSED!');
}

runUnitTests();
