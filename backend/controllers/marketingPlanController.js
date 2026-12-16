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
import { ROLES, ACCOUNT_STATUS } from '../constants/roles.js';
import User from '../models/User.js';
import Employee from '../models/Employee.js';
import {
  resolveEmployeeId,
  generateMarketingNumber,
  parsePagination,
  buildSearchFilter,
  isValidObjectId,
  handleMarketingError,
  addChatCommentToDoc,
  editChatCommentOnDoc,
  applyApprovalAction,
  syncMarketingEvidence,
  isMarketingLeadUser,
  isDocOwnedByEmployee,
  buildStaffOwnFilter,
  assertStaffOwnership,
  extractNormalizedRoles,
  isOnlyCooUser,
  COO_VISIBLE_PLAN_FILTER,
  normalizePlanKpiPercentages,
  computePlanAchievementSummary
} from './marketingHelpers.js';
import {
  normalizeReportKpis,
  syncKPITrackersFromReport
} from './marketingKpiSync.js';

const EMP_SELECT = 'employeeNumber name department jobTitle';
const EXEC_ROLE_SET = new Set([ROLES.SUPER_ADMIN, ROLES.CEO, ROLES.COO]);

const isMarketingExecutiveUser = (user) =>
  extractNormalizedRoles(user).some((r) => EXEC_ROLE_SET.has(r));

const canAccessActivity = (activity, employeeId, user) => {
  if (isMarketingLeadUser(user)) return true;
  if (!employeeId || !Array.isArray(activity?.assignedTo)) return false;
  return activity.assignedTo.some((a) => String(a?._id || a) === String(employeeId));
};

export const getMarketingStaff = async (req, res) => {
  try {
    const marketingUsers = await User.find({
      roles: { $in: [ROLES.MARKETING_STAFF, ROLES.MARKETING_HEAD] },
      accountStatus: ACCOUNT_STATUS.ACTIVE
    })
      .select('_id email roles')
      .lean();

    const userIds = marketingUsers.map((u) => u._id);
    const userRoleMap = new Map(marketingUsers.map((u) => [String(u._id), u.roles]));

    const employees = await Employee.find({ user: { $in: userIds } })
      .select('employeeNumber name department jobTitle email user')
      .sort({ 'name.first': 1, 'name.last': 1 })
      .lean();

    const data = employees.map((emp) => ({
      ...emp,
      roles: userRoleMap.get(String(emp.user)) || []
    }));

    return res.json({ success: true, data });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to fetch marketing staff');
  }
};

// ==========================================
// 0. Dashboard Summary
// ==========================================
export const getMarketingDashboard = async (req, res) => {
  try {
    const isLead = isMarketingLeadUser(req.user);
    const staffEmpId = isLead ? null : await resolveEmployeeId(req.user);
    const staffCreatedFilter = isLead ? {} : buildStaffOwnFilter(staffEmpId, ['createdBy']);
    const staffCreatedOrReqFilter = isLead ? {} : buildStaffOwnFilter(staffEmpId, ['createdBy', 'requestedBy']);
    const staffActivityFilter = isLead ? {} : buildStaffOwnFilter(staffEmpId, ['assignedTo']);
    const staffBudgetFilter = isLead ? {} : buildStaffOwnFilter(staffEmpId, ['requestedBy']);

    const planBaseFilter = {
      isDeleted: false,
      ...(isOnlyCooUser(req.user) ? COO_VISIBLE_PLAN_FILTER : {})
    };
    const [
      totalPlans,
      approvedPlans,
      pendingPlanApprovals,
      totalActivities,
      activeActivities,
      pendingActivityApprovals,
      totalReports,
      totalResearch,
      totalProposals,
      totalKpiTrackers,
      totalBudgetRequests,
      pendingBudgetApprovals,
      totalSnapshots,
      totalTenders,
      wonTenders,
      totalCpoRecords
    ] = await Promise.all([
      MarketingPlan.countDocuments(planBaseFilter),
      MarketingPlan.countDocuments({ isDeleted: false, approvalStatus: 'approved' }),
      MarketingPlan.countDocuments({ isDeleted: false, approvalStatus: { $in: ['requested', 'pending'] } }),
      MarketingActivity.countDocuments(staffActivityFilter),
      MarketingActivity.countDocuments({
        ...staffActivityFilter,
        status: { $in: ['started', 'processing', 'in_progress'] }
      }),
      MarketingActivityApprovalRequest.countDocuments({
        ...staffCreatedOrReqFilter,
        approvalStatus: { $in: ['requested', 'pending'] }
      }),
      MarketingActivityReport.countDocuments(staffCreatedFilter),
      MarketResearch.countDocuments(staffCreatedOrReqFilter),
      MarketingProposal.countDocuments(staffCreatedOrReqFilter),
      MarketingKPITracker.countDocuments(staffCreatedFilter),
      MarketingBudgetRequest.countDocuments(staffBudgetFilter),
      MarketingBudgetRequest.countDocuments({
        ...staffBudgetFilter,
        approvalStatus: { $in: ['requested', 'pending'] }
      }),
      MarketingProductSnapshot.countDocuments(staffCreatedFilter),
      Tender.countDocuments(staffCreatedOrReqFilter),
      Tender.countDocuments({ ...staffCreatedOrReqFilter, status: 'won' }),
      TenderCPORecord.countDocuments(staffCreatedFilter)
    ]);

    return res.json({
      success: true,
      data: {
        plans: { total: totalPlans, approved: approvedPlans, pendingApproval: pendingPlanApprovals },
        activities: { total: totalActivities, active: activeActivities },
        activityApprovals: { pending: pendingActivityApprovals },
        reports: { total: totalReports },
        research: { total: totalResearch },
        proposals: { total: totalProposals },
        kpiTrackers: { total: totalKpiTrackers },
        budgetRequests: { total: totalBudgetRequests, pendingApproval: pendingBudgetApprovals },
        productSnapshots: { total: totalSnapshots },
        tenders: { total: totalTenders, won: wonTenders },
        cpoRecords: { total: totalCpoRecords }
      }
    });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to load marketing dashboard');
  }
};

// ==========================================
// 1. MarketingPlan
// ==========================================
export const createMarketingPlan = async (req, res) => {
  try {
    const employeeId = await resolveEmployeeId(req.user);
    const planNumber =
      req.body.planNumber || (await generateMarketingNumber(MarketingPlan, 'planNumber', 'MKT-PLN'));

    const isExec = isMarketingExecutiveUser(req.user);
    const planData = {
      ...req.body,
      planNumber,
      planID: req.body.planID || planNumber,
      createdBy: req.body.createdBy || employeeId,
      isDeleted: false
    };

    if (!isExec) {
      planData.status = 'draft';
      planData.approvalStatus = 'not_requested';
      if (Array.isArray(planData.goal)) {
        planData.goal = planData.goal.map((g) => ({
          ...g,
          mainTasks: (g.mainTasks || []).map((t) => ({
            ...t,
            subtasks: (t.subtasks || []).map((s) => ({ ...s, status: 'pending' }))
          }))
        }));
      }
      if (Array.isArray(planData.kpi)) {
        planData.kpi = normalizePlanKpiPercentages(
          planData.kpi.map(({ performanceRating, ...rest }) => rest)
        );
      }
    } else if (Array.isArray(planData.kpi)) {
      planData.kpi = normalizePlanKpiPercentages(planData.kpi);
    }

    const plan = await MarketingPlan.create(planData);
    await syncMarketingEvidence({ entityType: 'MarketingPlan', doc: plan, body: req.body, user: req.user });

    return res.status(201).json({ success: true, data: plan });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to create marketing plan');
  }
};

export const getMarketingPlans = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = { isDeleted: false };

    if (isOnlyCooUser(req.user)) {
      filter.$and = [...(filter.$and || []), COO_VISIBLE_PLAN_FILTER];
    }

    if (req.query.planType) filter.planType = req.query.planType;
    if (req.query.periodType) filter.periodType = req.query.periodType;
    if (req.query.status) filter.status = req.query.status;
    if (req.query.approvalStatus) filter.approvalStatus = req.query.approvalStatus;
    if (req.query.priority) filter.priority = req.query.priority;

    const searchFilter = buildSearchFilter(req.query.search, ['planNumber', 'planID', 'remark']);
    if (searchFilter) Object.assign(filter, searchFilter);

    const [items, total] = await Promise.all([
      MarketingPlan.find(filter)
        .populate('createdBy', EMP_SELECT)
        .populate('planApproval.requestedBy', EMP_SELECT)
        .populate('planApproval.approvedBy', EMP_SELECT)
        .populate('evidenceId')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      MarketingPlan.countDocuments(filter)
    ]);

    return res.json({
      success: true,
      data: items,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to fetch marketing plans');
  }
};

export const getMarketingPlanById = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid marketing plan ID' });
    }
    const plan = await MarketingPlan.findOne({ _id: req.params.id, isDeleted: false })
      .populate('createdBy', EMP_SELECT)
      .populate('planApproval.requestedBy', EMP_SELECT)
      .populate('planApproval.approvedBy', EMP_SELECT)
      .populate('planApproval.approvalHistory.actionBy', EMP_SELECT)
      .populate('planApproval.comments.sender', EMP_SELECT)
      .populate('evidenceId');

    if (!plan) {
      return res.status(404).json({ success: false, message: 'Marketing plan not found' });
    }
    if (
      isOnlyCooUser(req.user) &&
      plan.status === 'draft' &&
      plan.approvalStatus === 'not_requested'
    ) {
      return res.status(403).json({
        success: false,
        message: 'Draft plans are not visible to COO until submitted for approval'
      });
    }
    return res.json({
      success: true,
      data: plan,
      achievementSummary: computePlanAchievementSummary(plan)
    });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to fetch marketing plan');
  }
};

export const updateMarketingPlan = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid marketing plan ID' });
    }
    const payload = { ...req.body };
    delete payload.isDeleted;

    if (!isMarketingExecutiveUser(req.user)) {
      if (payload.status && !['draft', 'pending'].includes(payload.status)) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden: only COO/CEO can set plan status to started, in_progress, completed, or cancelled'
        });
      }
      delete payload.approvalStatus;
      delete payload.planApproval;
      if (Array.isArray(payload.goal)) {
        payload.goal = payload.goal.map((g) => ({
          ...g,
          mainTasks: (g.mainTasks || []).map((t) => ({
            ...t,
            subtasks: (t.subtasks || []).map((s) => ({ ...s, status: 'pending' }))
          }))
        }));
      }
      if (Array.isArray(payload.kpi)) {
        payload.kpi = normalizePlanKpiPercentages(
          payload.kpi.map(({ performanceRating, ...rest }) => rest)
        );
      }
    } else if (Array.isArray(payload.kpi)) {
      payload.kpi = normalizePlanKpiPercentages(payload.kpi);
    }

    const plan = await MarketingPlan.findOneAndUpdate(
      { _id: req.params.id, isDeleted: false },
      payload,
      { new: true, runValidators: true }
    );
    if (!plan) {
      return res.status(404).json({ success: false, message: 'Marketing plan not found' });
    }
    await syncMarketingEvidence({ entityType: 'MarketingPlan', doc: plan, body: req.body, user: req.user });
    return res.json({
      success: true,
      data: plan,
      achievementSummary: computePlanAchievementSummary(plan)
    });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to update marketing plan');
  }
};

export const deleteMarketingPlan = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid marketing plan ID' });
    }
    const plan = await MarketingPlan.findOneAndUpdate(
      { _id: req.params.id, isDeleted: false },
      { isDeleted: true },
      { new: true }
    );
    if (!plan) {
      return res.status(404).json({ success: false, message: 'Marketing plan not found' });
    }
    return res.json({ success: true, message: 'Marketing plan deleted', data: plan });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to delete marketing plan');
  }
};

export const processMarketingPlanApproval = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid marketing plan ID' });
    }
    const plan = await MarketingPlan.findOne({ _id: req.params.id, isDeleted: false });
    if (!plan) {
      return res.status(404).json({ success: false, message: 'Marketing plan not found' });
    }

    const { action = 'requested', comment, attachments, kpiRatings } = req.body || {};
    const actorEmployeeId = await resolveEmployeeId(req.user);

    const { error } = applyApprovalAction({
      doc: plan,
      action,
      comment,
      attachments,
      actorEmployeeId,
      isPlan: true
    });
    if (error) return res.status(400).json({ success: false, message: error });

    if (isMarketingExecutiveUser(req.user) && Array.isArray(kpiRatings) && Array.isArray(plan.kpi)) {
      kpiRatings.forEach(({ index, kpiId, performanceRating }) => {
        const ratingNum = Number(performanceRating);
        if (Number.isNaN(ratingNum) || ratingNum < 0 || ratingNum > 5) return;
        if (kpiId) {
          const item = plan.kpi.id(kpiId);
          if (item) item.performanceRating = ratingNum;
        } else if (typeof index === 'number' && plan.kpi[index]) {
          plan.kpi[index].performanceRating = ratingNum;
        }
      });
    }

    await plan.save();
    return res.json({
      success: true,
      data: plan,
      achievementSummary: computePlanAchievementSummary(plan)
    });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to process marketing plan approval');
  }
};

export const addMarketingPlanComment = async (req, res) => {
  try {
    const plan = await MarketingPlan.findOne({ _id: req.params.id, isDeleted: false });
    if (!plan) return res.status(404).json({ success: false, message: 'Marketing plan not found' });
    if (!plan.planApproval) plan.planApproval = { approvalHistory: [], comments: [] };
    return addChatCommentToDoc({ doc: plan, commentsPath: 'planApproval.comments', req, res });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to add plan comment');
  }
};

export const editMarketingPlanComment = async (req, res) => {
  try {
    const plan = await MarketingPlan.findOne({ _id: req.params.id, isDeleted: false });
    if (!plan) return res.status(404).json({ success: false, message: 'Marketing plan not found' });
    return editChatCommentOnDoc({
      doc: plan,
      commentsPath: 'planApproval.comments',
      commentId: req.params.commentId,
      req,
      res
    });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to edit plan comment');
  }
};

// ==========================================
// 2. MarketingActivity
// ==========================================
export const createMarketingActivity = async (req, res) => {
  try {
    const employeeId = await resolveEmployeeId(req.user);
    const activityNumber =
      req.body.activityNumber ||
      (await generateMarketingNumber(MarketingActivity, 'activityNumber', 'MKT-ACT'));

    let assignedTo = Array.isArray(req.body.assignedTo) ? req.body.assignedTo : [];
    if (!isMarketingLeadUser(req.user) && employeeId && !assignedTo.some((id) => String(id) === String(employeeId))) {
      assignedTo = [...assignedTo, employeeId];
    }

    const activity = await MarketingActivity.create({
      ...req.body,
      assignedTo,
      activityNumber,
      createdBy: req.body.createdBy || employeeId
    });
    await syncMarketingEvidence({ entityType: 'MarketingActivity', doc: activity, body: req.body, user: req.user });
    return res.status(201).json({ success: true, data: activity });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to create marketing activity');
  }
};

export const getMarketingActivities = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {};

    if (!isMarketingLeadUser(req.user)) {
      const employeeId = await resolveEmployeeId(req.user);
      if (!employeeId) {
        return res.json({
          success: true,
          data: [],
          pagination: { page, limit, total: 0, pages: 0 }
        });
      }
      filter.assignedTo = employeeId;
    }

    if (req.query.planID) filter.planID = req.query.planID;
    if (req.query.planType) filter.planType = req.query.planType;
    if (req.query.channelType) filter.channelType = req.query.channelType;
    if (req.query.status) filter.status = req.query.status;
    if (req.query.priority) filter.priority = req.query.priority;
    if (req.query.isOutOfPlan !== undefined) {
      filter.isOutOfPlan = req.query.isOutOfPlan === 'true';
    }

    const searchFilter = buildSearchFilter(req.query.search, [
      'activityNumber',
      'mainTaskReference',
      'taskDetail'
    ]);
    if (searchFilter) Object.assign(filter, searchFilter);

    const [items, total] = await Promise.all([
      MarketingActivity.find(filter)
        .populate('createdBy', EMP_SELECT)
        .populate('assignedTo', EMP_SELECT)
        .populate('planID', 'planNumber planType periodType status')
        .populate('evidenceId')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      MarketingActivity.countDocuments(filter)
    ]);

    return res.json({
      success: true,
      data: items,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to fetch marketing activities');
  }
};

export const getMarketingActivityById = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid activity ID' });
    }
    const activity = await MarketingActivity.findById(req.params.id)
      .populate('createdBy', EMP_SELECT)
      .populate('assignedTo', EMP_SELECT)
      .populate('planID', 'planNumber planType periodType status')
      .populate('comments.sender', EMP_SELECT)
      .populate('evidenceId');

    if (!activity) return res.status(404).json({ success: false, message: 'Activity not found' });
    const employeeId = await resolveEmployeeId(req.user);
    if (!canAccessActivity(activity, employeeId, req.user)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you can only view tasks assigned to you'
      });
    }
    return res.json({ success: true, data: activity });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to fetch activity');
  }
};

export const updateMarketingActivity = async (req, res) => {
  try {
    const existing = await MarketingActivity.findById(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: 'Activity not found' });

    const employeeId = await resolveEmployeeId(req.user);
    if (!canAccessActivity(existing, employeeId, req.user)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you can only update tasks assigned to you'
      });
    }

    const updatePayload = { ...req.body };
    if (!isMarketingLeadUser(req.user)) {
      delete updatePayload.status;
    }

    const activity = await MarketingActivity.findByIdAndUpdate(req.params.id, updatePayload, {
      new: true,
      runValidators: true
    });
    await syncMarketingEvidence({ entityType: 'MarketingActivity', doc: activity, body: req.body, user: req.user });
    return res.json({ success: true, data: activity });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to update activity');
  }
};

export const updateMarketingActivityStatus = async (req, res) => {
  try {
    const existing = await MarketingActivity.findById(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: 'Activity not found' });

    const employeeId = await resolveEmployeeId(req.user);
    if (!canAccessActivity(existing, employeeId, req.user)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you can only update status for tasks assigned to you'
      });
    }

    const { status } = req.body || {};
    if (
      !isMarketingLeadUser(req.user) &&
      ['started', 'processing', 'in_progress', 'completed'].includes(status)
    ) {
      const latestApproval = await MarketingActivityApprovalRequest.findOne({
        activityID: existing._id
      })
        .sort({ createdAt: -1 })
        .lean();

      if (
        (latestApproval && latestApproval.approvalStatus !== 'approved') ||
        (existing.isOutOfPlan && (!latestApproval || latestApproval.approvalStatus !== 'approved'))
      ) {
        return res.status(400).json({
          success: false,
          message: 'Activity cannot be started or progressed until its approval request is approved'
        });
      }
    }

    const activity = await MarketingActivity.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, runValidators: true }
    );
    return res.json({ success: true, data: activity });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to update activity status');
  }
};

export const deleteMarketingActivity = async (req, res) => {
  try {
    const activity = await MarketingActivity.findByIdAndDelete(req.params.id);
    if (!activity) return res.status(404).json({ success: false, message: 'Activity not found' });
    return res.json({ success: true, message: 'Marketing activity deleted' });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to delete activity');
  }
};

export const addMarketingActivityComment = async (req, res) => {
  try {
    const activity = await MarketingActivity.findById(req.params.id);
    if (!activity) return res.status(404).json({ success: false, message: 'Activity not found' });
    const employeeId = await resolveEmployeeId(req.user);
    if (!canAccessActivity(activity, employeeId, req.user)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you can only comment on tasks assigned to you'
      });
    }
    return addChatCommentToDoc({ doc: activity, req, res });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to add activity comment');
  }
};

export const editMarketingActivityComment = async (req, res) => {
  try {
    const activity = await MarketingActivity.findById(req.params.id);
    if (!activity) return res.status(404).json({ success: false, message: 'Activity not found' });
    const employeeId = await resolveEmployeeId(req.user);
    if (!canAccessActivity(activity, employeeId, req.user)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you can only edit comments on tasks assigned to you'
      });
    }
    return editChatCommentOnDoc({ doc: activity, commentId: req.params.commentId, req, res });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to edit activity comment');
  }
};

// ==========================================
// 3. MarketingActivityApprovalRequest
// ==========================================
export const createActivityApprovalRequest = async (req, res) => {
  try {
    const employeeId = await resolveEmployeeId(req.user);
    const approvalRequestNumber =
      req.body.approvalRequestNumber ||
      (await generateMarketingNumber(
        MarketingActivityApprovalRequest,
        'approvalRequestNumber',
        'MKT-APR'
      ));

    const requestDoc = await MarketingActivityApprovalRequest.create({
      ...req.body,
      approvalRequestNumber,
      createdBy: req.body.createdBy || employeeId,
      requestedBy: req.body.requestedBy || employeeId,
      requestedAt: req.body.requestedAt || new Date(),
      approvalStatus: req.body.approvalStatus || 'requested',
      status: req.body.status || 'requested',
      approvalHistory: [
        {
          action: 'requested',
          actionBy: employeeId,
          comment: req.body.remark || 'Approval requested',
          attachments: Array.isArray(req.body.attachments) ? req.body.attachments : [],
          date: new Date()
        }
      ]
    });
    await syncMarketingEvidence({
      entityType: 'MarketingActivityApprovalRequest',
      doc: requestDoc,
      body: req.body,
      user: req.user
    });

    return res.status(201).json({ success: true, data: requestDoc });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to create activity approval request');
  }
};

export const getActivityApprovalRequests = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {};

    if (!isMarketingLeadUser(req.user)) {
      const empId = await resolveEmployeeId(req.user);
      Object.assign(filter, buildStaffOwnFilter(empId, ['createdBy', 'requestedBy']));
    }

    if (req.query.approvalStatus) filter.approvalStatus = req.query.approvalStatus;
    if (req.query.status) filter.status = req.query.status;
    if (req.query.channelType) filter.channelType = req.query.channelType;
    if (req.query.priority) filter.priority = req.query.priority;
    if (req.query.planID) filter.planID = req.query.planID;
    if (req.query.activityID) filter.activityID = req.query.activityID;

    const searchFilter = buildSearchFilter(req.query.search, [
      'approvalRequestNumber',
      'activityNumber',
      'taskDetail',
      'remark'
    ]);
    if (searchFilter) Object.assign(filter, searchFilter);

    const [items, total] = await Promise.all([
      MarketingActivityApprovalRequest.find(filter)
        .populate('createdBy requestedBy reviewedBy', EMP_SELECT)
        .populate('planID', 'planNumber planType')
        .populate('activityID', 'activityNumber status')
        .populate('evidenceId')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      MarketingActivityApprovalRequest.countDocuments(filter)
    ]);

    return res.json({
      success: true,
      data: items,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to fetch activity approval requests');
  }
};

export const getActivityApprovalRequestById = async (req, res) => {
  try {
    const doc = await MarketingActivityApprovalRequest.findById(req.params.id)
      .populate('createdBy requestedBy reviewedBy', EMP_SELECT)
      .populate('approvalHistory.actionBy', EMP_SELECT)
      .populate('comments.sender', EMP_SELECT)
      .populate('planID', 'planNumber planType')
      .populate('activityID', 'activityNumber status taskDetail')
      .populate('evidenceId');

    if (!doc) {
      return res.status(404).json({ success: false, message: 'Activity approval request not found' });
    }
    if (!isMarketingLeadUser(req.user)) {
      const empId = await resolveEmployeeId(req.user);
      if (!isDocOwnedByEmployee(doc, empId, ['createdBy', 'requestedBy'])) {
        return res.status(403).json({ success: false, message: 'Forbidden: you can only view your own approval requests' });
      }
    }
    return res.json({ success: true, data: doc });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to fetch activity approval request');
  }
};

export const updateActivityApprovalRequest = async (req, res) => {
  try {
    const existing = await MarketingActivityApprovalRequest.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Activity approval request not found' });
    }
    if (!isMarketingLeadUser(req.user)) {
      const empId = await resolveEmployeeId(req.user);
      if (!isDocOwnedByEmployee(existing, empId, ['createdBy', 'requestedBy'])) {
        return res.status(403).json({ success: false, message: 'Forbidden: you can only update your own approval requests' });
      }
    }
    const doc = await MarketingActivityApprovalRequest.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });
    await syncMarketingEvidence({
      entityType: 'MarketingActivityApprovalRequest',
      doc,
      body: req.body,
      user: req.user
    });
    return res.json({ success: true, data: doc });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to update activity approval request');
  }
};

export const reviewActivityApprovalRequest = async (req, res) => {
  try {
    const doc = await MarketingActivityApprovalRequest.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Activity approval request not found' });
    }

    const { action, comment, attachments } = req.body || {};
    const actorEmployeeId = await resolveEmployeeId(req.user);

    const { error } = applyApprovalAction({
      doc,
      action,
      comment,
      attachments,
      actorEmployeeId,
      hasHistory: true
    });
    if (error) return res.status(400).json({ success: false, message: error });

    doc.status = doc.approvalStatus;
    await doc.save();

    if (doc.activityID) {
      if (action === 'approved') {
        await MarketingActivity.findOneAndUpdate(
          { _id: doc.activityID, status: 'pending' },
          { status: 'started' }
        );
      } else if (action === 'rejected') {
        await MarketingActivity.findByIdAndUpdate(doc.activityID, { status: 'cancelled' });
      } else if (['returned_for_revision', 'requested', 'resubmitted'].includes(action)) {
        await MarketingActivity.findByIdAndUpdate(doc.activityID, { status: 'pending' });
      }
    }

    return res.json({ success: true, data: doc });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to review activity approval request');
  }
};

export const deleteActivityApprovalRequest = async (req, res) => {
  try {
    const doc = await MarketingActivityApprovalRequest.findByIdAndDelete(req.params.id);
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Activity approval request not found' });
    }
    return res.json({ success: true, message: 'Activity approval request deleted' });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to delete activity approval request');
  }
};

export const addApprovalRequestComment = async (req, res) => {
  try {
    const doc = await MarketingActivityApprovalRequest.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Activity approval request not found' });
    }
    if (!(await assertStaffOwnership(doc, req, res, ['createdBy', 'requestedBy']))) return;
    return addChatCommentToDoc({ doc, req, res });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to add approval request comment');
  }
};

export const editApprovalRequestComment = async (req, res) => {
  try {
    const doc = await MarketingActivityApprovalRequest.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Activity approval request not found' });
    }
    if (!(await assertStaffOwnership(doc, req, res, ['createdBy', 'requestedBy']))) return;
    return editChatCommentOnDoc({ doc, commentId: req.params.commentId, req, res });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to edit approval request comment');
  }
};

// ==========================================
// 4. MarketingActivityReport
// ==========================================
export const createActivityReport = async (req, res) => {
  try {
    const employeeId = await resolveEmployeeId(req.user);
    const reportNumber =
      req.body.reportNumber ||
      (await generateMarketingNumber(MarketingActivityReport, 'reportNumber', 'MKT-RPT'));

    const createPayload = { ...req.body };
    if (Array.isArray(createPayload.kpi)) {
      createPayload.kpi = normalizeReportKpis(createPayload.kpi);
    }
    if (!isMarketingLeadUser(req.user)) {
      delete createPayload.createdBy;
      delete createPayload.managementComments;
      if (createPayload.status === 'reviewed') {
        createPayload.status = 'submitted';
      }
    }

    const report = await MarketingActivityReport.create({
      ...createPayload,
      reportNumber,
      reportCode: createPayload.reportCode || reportNumber,
      createdBy: isMarketingLeadUser(req.user) ? createPayload.createdBy || employeeId : employeeId
    });
    await syncMarketingEvidence({
      entityType: 'MarketingActivityReport',
      doc: report,
      body: req.body,
      user: req.user
    });
    if (report.activityID) {
      const nextActStatus =
        report.status === 'in_progress'
          ? 'in_progress'
          : ['completed', 'submitted', 'reviewed'].includes(report.status)
          ? 'completed'
          : null;
      if (nextActStatus) {
        await MarketingActivity.findByIdAndUpdate(report.activityID, { status: nextActStatus });
      }
    }
    const syncedKpis = await syncKPITrackersFromReport(report);
    return res.status(201).json({ success: true, data: report, syncedKpis });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to create activity report');
  }
};

export const getActivityReports = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {};

    if (!isMarketingLeadUser(req.user)) {
      const empId = await resolveEmployeeId(req.user);
      Object.assign(filter, buildStaffOwnFilter(empId, ['createdBy']));
    }

    if (req.query.planID) filter.planID = req.query.planID;
    if (req.query.activityID) filter.activityID = req.query.activityID;
    if (req.query.planType) filter.planType = req.query.planType;
    if (req.query.channelType) filter.channelType = req.query.channelType;
    if (req.query.status) filter.status = req.query.status;

    const searchFilter = buildSearchFilter(req.query.search, [
      'reportNumber',
      'reportCode',
      'locationAddress',
      'taskDescription'
    ]);
    if (searchFilter) Object.assign(filter, searchFilter);

    const [items, total] = await Promise.all([
      MarketingActivityReport.find(filter)
        .populate('createdBy', EMP_SELECT)
        .populate('planID', 'planNumber planType')
        .populate('activityID', 'activityNumber taskDetail')
        .populate('evidenceId')
        .sort({ reportDate: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit),
      MarketingActivityReport.countDocuments(filter)
    ]);

    return res.json({
      success: true,
      data: items,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to fetch activity reports');
  }
};

export const getActivityReportById = async (req, res) => {
  try {
    const report = await MarketingActivityReport.findById(req.params.id)
      .populate('createdBy', EMP_SELECT)
      .populate('planID', 'planNumber planType')
      .populate('activityID', 'activityNumber taskDetail')
      .populate('comments.sender', EMP_SELECT)
      .populate('evidenceId');

    if (!report) return res.status(404).json({ success: false, message: 'Activity report not found' });
    if (!isMarketingLeadUser(req.user)) {
      const empId = await resolveEmployeeId(req.user);
      if (!isDocOwnedByEmployee(report, empId, ['createdBy'])) {
        return res.status(403).json({ success: false, message: 'Forbidden: you can only view your own reports' });
      }
    }
    return res.json({ success: true, data: report });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to fetch activity report');
  }
};

export const updateActivityReport = async (req, res) => {
  try {
    const existing = await MarketingActivityReport.findById(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: 'Activity report not found' });
    if (!isMarketingLeadUser(req.user)) {
      const empId = await resolveEmployeeId(req.user);
      if (!isDocOwnedByEmployee(existing, empId, ['createdBy'])) {
        return res.status(403).json({ success: false, message: 'Forbidden: you can only update your own reports' });
      }
    }

    const updatePayload = { ...req.body };
    if (Array.isArray(updatePayload.kpi)) {
      updatePayload.kpi = normalizeReportKpis(updatePayload.kpi);
    }
    if (!isMarketingLeadUser(req.user)) {
      delete updatePayload.createdBy;
      delete updatePayload.managementComments;
      if (updatePayload.status === 'reviewed') {
        updatePayload.status = existing.status === 'reviewed' ? 'reviewed' : 'submitted';
      }
    }

    const report = await MarketingActivityReport.findByIdAndUpdate(req.params.id, updatePayload, {
      new: true,
      runValidators: true
    });
    await syncMarketingEvidence({
      entityType: 'MarketingActivityReport',
      doc: report,
      body: req.body,
      user: req.user
    });
    if (report.activityID && report.status) {
      const nextActStatus =
        report.status === 'in_progress'
          ? 'in_progress'
          : ['completed', 'submitted', 'reviewed'].includes(report.status)
          ? 'completed'
          : null;
      if (nextActStatus) {
        await MarketingActivity.findByIdAndUpdate(report.activityID, { status: nextActStatus });
      }
    }
    const syncedKpis = await syncKPITrackersFromReport(report);
    return res.json({ success: true, data: report, syncedKpis });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to update activity report');
  }
};

export const updateActivityReportStatus = async (req, res) => {
  try {
    const existing = await MarketingActivityReport.findById(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: 'Activity report not found' });
    if (!(await assertStaffOwnership(existing, req, res, ['createdBy']))) return;

    const { status, managementComments } = req.body || {};
    if (!isMarketingLeadUser(req.user) && status === 'reviewed') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: only marketing leadership can mark a report as reviewed'
      });
    }

    const update = {};
    if (status) update.status = status;
    if (isMarketingLeadUser(req.user) && managementComments !== undefined) {
      update.managementComments = managementComments;
    }

    const report = await MarketingActivityReport.findByIdAndUpdate(req.params.id, update, {
      new: true,
      runValidators: true
    });
    await syncMarketingEvidence({
      entityType: 'MarketingActivityReport',
      doc: report,
      body: req.body,
      user: req.user
    });
    if (report.activityID && status) {
      const nextActStatus =
        status === 'in_progress'
          ? 'in_progress'
          : ['completed', 'submitted', 'reviewed'].includes(status)
          ? 'completed'
          : null;
      if (nextActStatus) {
        await MarketingActivity.findByIdAndUpdate(report.activityID, { status: nextActStatus });
      }
    }
    const syncedKpis = await syncKPITrackersFromReport(report);
    return res.json({ success: true, data: report, syncedKpis });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to update activity report status');
  }
};

export const deleteActivityReport = async (req, res) => {
  try {
    const report = await MarketingActivityReport.findByIdAndDelete(req.params.id);
    if (!report) return res.status(404).json({ success: false, message: 'Activity report not found' });
    await syncKPITrackersFromReport(report, { deleted: true });
    return res.json({ success: true, message: 'Activity report deleted' });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to delete activity report');
  }
};

export const addActivityReportComment = async (req, res) => {
  try {
    const report = await MarketingActivityReport.findById(req.params.id);
    if (!report) return res.status(404).json({ success: false, message: 'Activity report not found' });
    if (!(await assertStaffOwnership(report, req, res, ['createdBy']))) return;
    return addChatCommentToDoc({ doc: report, req, res });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to add activity report comment');
  }
};

export const editActivityReportComment = async (req, res) => {
  try {
    const report = await MarketingActivityReport.findById(req.params.id);
    if (!report) return res.status(404).json({ success: false, message: 'Activity report not found' });
    if (!(await assertStaffOwnership(report, req, res, ['createdBy']))) return;
    return editChatCommentOnDoc({ doc: report, commentId: req.params.commentId, req, res });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to edit activity report comment');
  }
};
