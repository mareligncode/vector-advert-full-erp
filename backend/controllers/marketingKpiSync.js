import MarketingPlan from '../models/MarketingPlan.js';
import MarketingActivity from '../models/MarketingActivity.js';
import MarketingKPITracker from '../models/MarketingKPITracker.js';
import {
  generateMarketingNumber,
  isValidObjectId,
  computePlanAchievementSummary
} from './marketingHelpers.js';

export const KPI_ELIGIBLE_REPORT_STATUSES = new Set(['completed', 'submitted', 'reviewed']);

export const deriveKpiActivityStatus = (pct) => {
  const val = Number(pct || 0);
  if (val >= 100) return 'excellent';
  if (val >= 80) return 'very_good';
  if (val >= 60) return 'good';
  if (val >= 40) return 'fair';
  return 'poor';
};

export const normalizeReportKpis = (kpis = []) =>
  (Array.isArray(kpis) ? kpis : []).map((rk) => {
    const target = Number(rk?.targetNumber || 0);
    const hasActual =
      rk?.actualValue !== undefined && rk?.actualValue !== null && rk?.actualValue !== '';
    let actual = hasActual ? Number(rk.actualValue || 0) : 0;
    let pct = Number(rk?.achievedPercentage || 0);

    if (hasActual && actual > 0 && pct === 0 && target > 0) {
      pct = Number(((actual / target) * 100).toFixed(2));
    } else if ((!hasActual || actual === 0) && pct > 0 && target > 0) {
      actual = Number(((target * pct) / 100).toFixed(2));
    }

    return {
      ...rk,
      targetNumber: target,
      actualValue: actual,
      achievedPercentage: pct,
      amountBirr: Number(rk?.amountBirr || 0)
    };
  });

export const recalculateMarketingPlanFromTrackers = async (planId, affectedKpiIds = []) => {
  if (!planId || !isValidObjectId(planId)) return null;
  const plan = await MarketingPlan.findOne({ _id: planId, isDeleted: false });
  if (!plan) return null;

  const trackers = await MarketingKPITracker.find({ planID: planId }).lean();
  const affectedSet = new Set(affectedKpiIds.filter(Boolean).map(String));

  if (Array.isArray(plan.kpi)) {
    for (const kpiItem of plan.kpi) {
      const kpiIdStr = String(kpiItem._id);
      const kpiNameLower = String(kpiItem.name || '').trim().toLowerCase();
      const matching = trackers.filter((t) => {
        if (t.planKpiId) return String(t.planKpiId) === kpiIdStr;
        const tName = String(t.kpiName || t.mainTask || '').trim().toLowerCase();
        return Boolean(kpiNameLower && tName && tName === kpiNameLower);
      });

      if (matching.length > 0 || affectedSet.has(kpiIdStr)) {
        kpiItem.actualNumber = matching.reduce((sum, t) => sum + Number(t.actualValue || 0), 0);
        kpiItem.revenueGenerated = matching.reduce(
          (sum, t) => sum + Number(t.revenueGenerated || 0),
          0
        );
      }
      const target = Number(kpiItem.targetNumber || 0);
      kpiItem.planAchieved =
        target > 0
          ? Number(((Number(kpiItem.actualNumber || 0) / target) * 100).toFixed(2))
          : Number(kpiItem.planAchieved || 0);
    }
    plan.markModified('kpi');
    await plan.save();
  }

  return computePlanAchievementSummary(plan);
};

const findMatchingPlanKpi = (plan, { planKpiId, kpiName, measurementUnit }) => {
  const kpis = Array.isArray(plan?.kpi) ? plan.kpi : [];
  if (planKpiId) {
    const byId = kpis.find((k) => String(k._id) === String(planKpiId));
    if (byId) return byId;
  }
  const candidate = String(kpiName || measurementUnit || '').trim().toLowerCase();
  if (candidate) {
    return (
      kpis.find((k) => String(k.name || '').trim().toLowerCase() === candidate) || null
    );
  }
  return null;
};

export const syncKPITrackersFromReport = async (report, { deleted = false } = {}) => {
  if (!report?._id) return [];

  const existingTrackers = await MarketingKPITracker.find({ reportID: report._id })
    .sort({ createdAt: 1 })
    .lean();

  const planToKpis = new Map();
  const trackAffectedPlan = (pId, kId) => {
    if (!pId) return;
    const key = String(pId);
    if (!planToKpis.has(key)) planToKpis.set(key, new Set());
    if (kId) planToKpis.get(key).add(String(kId));
  };

  existingTrackers.forEach((t) => trackAffectedPlan(t.planID, t.planKpiId));

  if (existingTrackers.length > 0) {
    await MarketingKPITracker.deleteMany({ reportID: report._id });
  }

  const eligible =
    !deleted &&
    KPI_ELIGIBLE_REPORT_STATUSES.has(report.status) &&
    Array.isArray(report.kpi) &&
    report.kpi.length > 0;

  if (!eligible) {
    for (const [planId, kpiSet] of planToKpis.entries()) {
      await recalculateMarketingPlanFromTrackers(planId, [...kpiSet]);
    }
    return [];
  }

  const activity =
    report.activityID && isValidObjectId(report.activityID)
      ? await MarketingActivity.findById(report.activityID).lean()
      : null;

  const effectivePlanId = report.planID || activity?.planID || null;
  const plan =
    effectivePlanId && isValidObjectId(effectivePlanId)
      ? await MarketingPlan.findOne({ _id: effectivePlanId, isDeleted: false }).lean()
      : null;

  const createdTrackers = [];
  for (let idx = 0; idx < report.kpi.length; idx += 1) {
    const rk = report.kpi[idx];
    const matchedPlanKpi = findMatchingPlanKpi(plan, {
      planKpiId: rk.planKpiId || activity?.planKpiId,
      kpiName: rk.kpiName,
      measurementUnit: rk.measurementUnit
    });

    const plannedValue = Number(rk.targetNumber || matchedPlanKpi?.targetNumber || 0);
    const hasActual =
      rk.actualValue !== undefined && rk.actualValue !== null && Number(rk.actualValue) !== 0;
    const actualValue = hasActual
      ? Number(rk.actualValue)
      : plannedValue > 0 && Number(rk.achievedPercentage || 0) > 0
      ? Number(((plannedValue * Number(rk.achievedPercentage)) / 100).toFixed(2))
      : Number(rk.actualValue ?? rk.achievedPercentage ?? 0);

    const pct =
      plannedValue > 0
        ? (actualValue / plannedValue) * 100
        : Number(rk.achievedPercentage || 0);

    const resolvedPlanKpiId = rk.planKpiId || matchedPlanKpi?._id || activity?.planKpiId || null;
    const resolvedKpiName =
      rk.kpiName || matchedPlanKpi?.name || rk.measurementUnit || '';
    const resolvedUnit =
      rk.measurementUnit || matchedPlanKpi?.measurementUnit || '';
    const mainTask =
      resolvedKpiName ||
      activity?.mainTaskReference ||
      activity?.taskDetail ||
      report.taskDescription ||
      report.reportNumber;

    const trackerNumber =
      existingTrackers[idx]?.trackerNumber ||
      (await generateMarketingNumber(MarketingKPITracker, 'trackerNumber', 'MKT-KPI'));

    const trackerDoc = await MarketingKPITracker.create({
      trackerNumber,
      planID: effectivePlanId || undefined,
      planKpiId: resolvedPlanKpiId,
      activityID: report.activityID || activity?._id || null,
      reportID: report._id,
      sourceType: 'activity_report',
      kpiName: resolvedKpiName,
      measurementUnit: resolvedUnit,
      planType: report.planType || activity?.planType || plan?.periodType || 'monthly',
      recordedDate: report.reportDate || new Date(),
      mainTask,
      plannedValue,
      actualValue,
      revenueGenerated: Number(rk.amountBirr || 0),
      analysisNotes: report.taskDescription || report.managementComments || '',
      activityStatus: deriveKpiActivityStatus(pct),
      createdBy: report.createdBy
    });

    createdTrackers.push(trackerDoc);
    trackAffectedPlan(effectivePlanId, resolvedPlanKpiId);
  }

  for (const [planId, kpiSet] of planToKpis.entries()) {
    await recalculateMarketingPlanFromTrackers(planId, [...kpiSet]);
  }

  return createdTrackers;
};
