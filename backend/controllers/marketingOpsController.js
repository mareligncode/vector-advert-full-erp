import MarketResearch from '../models/MarketResearch.js';
import MarketingProposal from '../models/MarketingProposal.js';
import MarketingKPITracker from '../models/MarketingKPITracker.js';
import MarketingBudgetRequest from '../models/MarketingBudgetRequest.js';
import MarketingProductSnapshot from '../models/MarketingProductSnapshot.js';
import Tender from '../models/Tender.js';
import TenderCPORecord from '../models/TenderCPORecord.js';
import {
  resolveEmployeeId,
  generateMarketingNumber,
  parsePagination,
  buildSearchFilter,
  handleMarketingError,
  addChatCommentToDoc,
  editChatCommentOnDoc,
  applyApprovalAction,
  syncMarketingEvidence,
  isMarketingLeadUser,
  buildStaffOwnFilter,
  assertStaffOwnership
} from './marketingHelpers.js';

const EMP_SELECT = 'employeeNumber name department jobTitle';

// ==========================================
// 5. MarketResearch
// ==========================================
export const createMarketResearch = async (req, res) => {
  try {
    const employeeId = await resolveEmployeeId(req.user);
    const researchNumber =
      req.body.researchNumber ||
      (await generateMarketingNumber(MarketResearch, 'researchNumber', 'MKT-RES'));

    const doc = await MarketResearch.create({
      ...req.body,
      researchNumber,
      researchCode: req.body.researchCode || researchNumber,
      createdBy: req.body.createdBy || employeeId
    });
    await syncMarketingEvidence({ entityType: 'MarketResearch', doc, body: req.body, user: req.user });
    return res.status(201).json({ success: true, data: doc });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to create market research');
  }
};

export const getMarketResearchList = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {};
    if (!isMarketingLeadUser(req.user)) {
      const empId = await resolveEmployeeId(req.user);
      Object.assign(filter, buildStaffOwnFilter(empId, ['createdBy', 'requestedBy']));
    }
    if (req.query.status) filter.status = req.query.status;
    if (req.query.approvalStatus) filter.approvalStatus = req.query.approvalStatus;
    if (req.query.priority) filter.priority = req.query.priority;

    const searchFilter = buildSearchFilter(req.query.search, [
      'researchNumber',
      'researchCode',
      'title',
      'researchType',
      'objective'
    ]);
    if (searchFilter) Object.assign(filter, searchFilter);

    const [items, total] = await Promise.all([
      MarketResearch.find(filter)
        .populate('createdBy requestedBy reviewedBy', EMP_SELECT)
        .populate('evidenceId')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      MarketResearch.countDocuments(filter)
    ]);

    return res.json({
      success: true,
      data: items,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to fetch market research');
  }
};

export const getMarketResearchById = async (req, res) => {
  try {
    const doc = await MarketResearch.findById(req.params.id)
      .populate('createdBy requestedBy reviewedBy', EMP_SELECT)
      .populate('comments.sender', EMP_SELECT)
      .populate('evidenceId');
    if (!doc) return res.status(404).json({ success: false, message: 'Market research not found' });
    if (!(await assertStaffOwnership(doc, req, res, ['createdBy', 'requestedBy']))) return;
    return res.json({ success: true, data: doc });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to fetch market research');
  }
};

export const updateMarketResearch = async (req, res) => {
  try {
    const existing = await MarketResearch.findById(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: 'Market research not found' });
    if (!(await assertStaffOwnership(existing, req, res, ['createdBy', 'requestedBy']))) return;
    const doc = await MarketResearch.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });
    await syncMarketingEvidence({ entityType: 'MarketResearch', doc, body: req.body, user: req.user });
    return res.json({ success: true, data: doc });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to update market research');
  }
};

export const processMarketResearchApproval = async (req, res) => {
  try {
    const doc = await MarketResearch.findById(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: 'Market research not found' });

    const { action = 'requested', comment, attachments } = req.body || {};
    const actorEmployeeId = await resolveEmployeeId(req.user);

    const { error } = applyApprovalAction({
      doc,
      action,
      comment,
      attachments,
      actorEmployeeId,
      hasHistory: false
    });
    if (error) return res.status(400).json({ success: false, message: error });

    if (['requested', 'approved', 'rejected'].includes(action)) {
      doc.status = action;
    } else if (action === 'resubmitted') {
      doc.status = 'pending';
    }
    await doc.save();
    return res.json({ success: true, data: doc });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to process market research approval');
  }
};

export const deleteMarketResearch = async (req, res) => {
  try {
    const doc = await MarketResearch.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: 'Market research not found' });
    return res.json({ success: true, message: 'Market research deleted' });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to delete market research');
  }
};

export const addMarketResearchComment = async (req, res) => {
  try {
    const doc = await MarketResearch.findById(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: 'Market research not found' });
    return addChatCommentToDoc({ doc, req, res });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to add market research comment');
  }
};

export const editMarketResearchComment = async (req, res) => {
  try {
    const doc = await MarketResearch.findById(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: 'Market research not found' });
    return editChatCommentOnDoc({ doc, commentId: req.params.commentId, req, res });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to edit market research comment');
  }
};

// ==========================================
// 6. MarketingProposal
// ==========================================
export const createMarketingProposal = async (req, res) => {
  try {
    const employeeId = await resolveEmployeeId(req.user);
    const proposalNumber =
      req.body.proposalNumber ||
      (await generateMarketingNumber(MarketingProposal, 'proposalNumber', 'MKT-PRP'));

    const doc = await MarketingProposal.create({
      ...req.body,
      proposalNumber,
      proposalCode: req.body.proposalCode || proposalNumber,
      createdBy: req.body.createdBy || employeeId
    });
    await syncMarketingEvidence({ entityType: 'MarketingProposal', doc, body: req.body, user: req.user });
    return res.status(201).json({ success: true, data: doc });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to create marketing proposal');
  }
};

export const getMarketingProposals = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {};
    if (!isMarketingLeadUser(req.user)) {
      const empId = await resolveEmployeeId(req.user);
      Object.assign(filter, buildStaffOwnFilter(empId, ['createdBy', 'requestedBy']));
    }
    if (req.query.status) filter.status = req.query.status;
    if (req.query.approvalStatus) filter.approvalStatus = req.query.approvalStatus;
    if (req.query.priority) filter.priority = req.query.priority;

    const searchFilter = buildSearchFilter(req.query.search, [
      'proposalNumber',
      'proposalCode',
      'title',
      'proposalType',
      'objective'
    ]);
    if (searchFilter) Object.assign(filter, searchFilter);

    const [items, total] = await Promise.all([
      MarketingProposal.find(filter)
        .populate('createdBy requestedBy reviewedBy', EMP_SELECT)
        .populate('evidenceId')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      MarketingProposal.countDocuments(filter)
    ]);

    return res.json({
      success: true,
      data: items,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to fetch marketing proposals');
  }
};

export const getMarketingProposalById = async (req, res) => {
  try {
    const doc = await MarketingProposal.findById(req.params.id)
      .populate('createdBy requestedBy reviewedBy', EMP_SELECT)
      .populate('comments.sender', EMP_SELECT)
      .populate('evidenceId');
    if (!doc) return res.status(404).json({ success: false, message: 'Marketing proposal not found' });
    if (!(await assertStaffOwnership(doc, req, res, ['createdBy', 'requestedBy']))) return;
    return res.json({ success: true, data: doc });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to fetch marketing proposal');
  }
};

export const updateMarketingProposal = async (req, res) => {
  try {
    const existing = await MarketingProposal.findById(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: 'Marketing proposal not found' });
    if (!(await assertStaffOwnership(existing, req, res, ['createdBy', 'requestedBy']))) return;
    const doc = await MarketingProposal.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });
    await syncMarketingEvidence({ entityType: 'MarketingProposal', doc, body: req.body, user: req.user });
    return res.json({ success: true, data: doc });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to update marketing proposal');
  }
};

export const processMarketingProposalApproval = async (req, res) => {
  try {
    const doc = await MarketingProposal.findById(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: 'Marketing proposal not found' });

    const { action = 'requested', comment, attachments } = req.body || {};
    const actorEmployeeId = await resolveEmployeeId(req.user);

    const { error } = applyApprovalAction({
      doc,
      action,
      comment,
      attachments,
      actorEmployeeId,
      hasHistory: false
    });
    if (error) return res.status(400).json({ success: false, message: error });

    if (['requested', 'approved', 'rejected'].includes(action)) {
      doc.status = action;
    } else if (action === 'resubmitted') {
      doc.status = 'pending';
    }
    await doc.save();
    return res.json({ success: true, data: doc });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to process proposal approval');
  }
};

export const deleteMarketingProposal = async (req, res) => {
  try {
    const doc = await MarketingProposal.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: 'Marketing proposal not found' });
    return res.json({ success: true, message: 'Marketing proposal deleted' });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to delete marketing proposal');
  }
};

export const addMarketingProposalComment = async (req, res) => {
  try {
    const doc = await MarketingProposal.findById(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: 'Marketing proposal not found' });
    return addChatCommentToDoc({ doc, req, res });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to add proposal comment');
  }
};

export const editMarketingProposalComment = async (req, res) => {
  try {
    const doc = await MarketingProposal.findById(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: 'Marketing proposal not found' });
    return editChatCommentOnDoc({ doc, commentId: req.params.commentId, req, res });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to edit proposal comment');
  }
};

// ==========================================
// 7. MarketingKPITracker
// ==========================================
export const createKPITracker = async (req, res) => {
  try {
    const employeeId = await resolveEmployeeId(req.user);
    const trackerNumber =
      req.body.trackerNumber ||
      (await generateMarketingNumber(MarketingKPITracker, 'trackerNumber', 'MKT-KPI'));

    const doc = await MarketingKPITracker.create({
      ...req.body,
      trackerNumber,
      createdBy: req.body.createdBy || employeeId
    });
    return res.status(201).json({ success: true, data: doc });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to create KPI tracker');
  }
};

export const getKPITrackers = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {};
    if (!isMarketingLeadUser(req.user)) {
      const empId = await resolveEmployeeId(req.user);
      Object.assign(filter, buildStaffOwnFilter(empId, ['createdBy']));
    }
    if (req.query.planID) filter.planID = req.query.planID;
    if (req.query.planType) filter.planType = req.query.planType;
    if (req.query.activityStatus) filter.activityStatus = req.query.activityStatus;

    const searchFilter = buildSearchFilter(req.query.search, [
      'trackerNumber',
      'mainTask',
      'analysisNotes'
    ]);
    if (searchFilter) Object.assign(filter, searchFilter);

    const [items, total] = await Promise.all([
      MarketingKPITracker.find(filter)
        .populate('createdBy', EMP_SELECT)
        .populate('planID', 'planNumber planType periodType')
        .sort({ recordedDate: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit),
      MarketingKPITracker.countDocuments(filter)
    ]);

    return res.json({
      success: true,
      data: items,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to fetch KPI trackers');
  }
};

export const getKPITrackerById = async (req, res) => {
  try {
    const doc = await MarketingKPITracker.findById(req.params.id)
      .populate('createdBy', EMP_SELECT)
      .populate('planID', 'planNumber planType periodType');
    if (!doc) return res.status(404).json({ success: false, message: 'KPI tracker not found' });
    if (!(await assertStaffOwnership(doc, req, res, ['createdBy']))) return;
    return res.json({ success: true, data: doc });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to fetch KPI tracker');
  }
};

export const updateKPITracker = async (req, res) => {
  try {
    const doc = await MarketingKPITracker.findById(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: 'KPI tracker not found' });
    if (!(await assertStaffOwnership(doc, req, res, ['createdBy']))) return;
    Object.assign(doc, req.body);
    await doc.save();
    await syncMarketingEvidence({
      entityType: 'MarketingBudgetRequest',
      doc,
      body: req.body,
      user: req.user
    });
    return res.json({ success: true, data: doc });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to update KPI tracker');
  }
};

export const deleteKPITracker = async (req, res) => {
  try {
    const doc = await MarketingKPITracker.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: 'KPI tracker not found' });
    return res.json({ success: true, message: 'KPI tracker deleted' });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to delete KPI tracker');
  }
};

// ==========================================
// 8. MarketingBudgetRequest
// ==========================================
export const createBudgetRequest = async (req, res) => {
  try {
    const employeeId = await resolveEmployeeId(req.user);
    const budgetNumber =
      req.body.budgetNumber ||
      (await generateMarketingNumber(MarketingBudgetRequest, 'budgetNumber', 'MKT-BDG'));

    const doc = await MarketingBudgetRequest.create({
      ...req.body,
      budgetNumber,
      budgetCode: req.body.budgetCode || budgetNumber,
      requestedBy: req.body.requestedBy || employeeId
    });
    await syncMarketingEvidence({
      entityType: 'MarketingBudgetRequest',
      doc,
      body: req.body,
      user: req.user
    });
    return res.status(201).json({ success: true, data: doc });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to create budget request');
  }
};

export const getBudgetRequests = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {};
    if (!isMarketingLeadUser(req.user)) {
      const empId = await resolveEmployeeId(req.user);
      Object.assign(filter, buildStaffOwnFilter(empId, ['requestedBy']));
    }
    if (req.query.status) filter.status = req.query.status;
    if (req.query.approvalStatus) filter.approvalStatus = req.query.approvalStatus;
    if (req.query.priority) filter.priority = req.query.priority;

    const searchFilter = buildSearchFilter(req.query.search, [
      'budgetNumber',
      'budgetCode',
      'title',
      'requestType',
      'requestReason'
    ]);
    if (searchFilter) Object.assign(filter, searchFilter);

    const [items, total] = await Promise.all([
      MarketingBudgetRequest.find(filter)
        .populate('requestedBy reviewedBy', EMP_SELECT)
        .populate('evidenceId')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      MarketingBudgetRequest.countDocuments(filter)
    ]);

    return res.json({
      success: true,
      data: items,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to fetch budget requests');
  }
};

export const getBudgetRequestById = async (req, res) => {
  try {
    const doc = await MarketingBudgetRequest.findById(req.params.id)
      .populate('requestedBy reviewedBy', EMP_SELECT)
      .populate('approvalHistory.actionBy', EMP_SELECT)
      .populate('comments.sender', EMP_SELECT)
      .populate('evidenceId');
    if (!doc) return res.status(404).json({ success: false, message: 'Budget request not found' });
    if (!(await assertStaffOwnership(doc, req, res, ['requestedBy']))) return;
    return res.json({ success: true, data: doc });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to fetch budget request');
  }
};

export const updateBudgetRequest = async (req, res) => {
  try {
    const doc = await MarketingBudgetRequest.findById(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: 'Budget request not found' });
    if (!(await assertStaffOwnership(doc, req, res, ['requestedBy']))) return;
    Object.assign(doc, req.body);
    await doc.save();
    await syncMarketingEvidence({
      entityType: 'MarketingBudgetRequest',
      doc,
      body: req.body,
      user: req.user
    });
    return res.json({ success: true, data: doc });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to update budget request');
  }
};

export const processBudgetRequestApproval = async (req, res) => {
  try {
    const doc = await MarketingBudgetRequest.findById(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: 'Budget request not found' });

    const { action = 'requested', comment, attachments } = req.body || {};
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

    doc.status = doc.approvalStatus === 'pending' ? 'pending' : doc.approvalStatus;
    await doc.save();
    return res.json({ success: true, data: doc });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to process budget request approval');
  }
};

export const deleteBudgetRequest = async (req, res) => {
  try {
    const doc = await MarketingBudgetRequest.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: 'Budget request not found' });
    return res.json({ success: true, message: 'Budget request deleted' });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to delete budget request');
  }
};

export const addBudgetRequestComment = async (req, res) => {
  try {
    const doc = await MarketingBudgetRequest.findById(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: 'Budget request not found' });
    return addChatCommentToDoc({ doc, req, res });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to add budget request comment');
  }
};

export const editBudgetRequestComment = async (req, res) => {
  try {
    const doc = await MarketingBudgetRequest.findById(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: 'Budget request not found' });
    return editChatCommentOnDoc({ doc, commentId: req.params.commentId, req, res });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to edit budget request comment');
  }
};

// ==========================================
// 9. MarketingProductSnapshot
// ==========================================
export const createProductSnapshot = async (req, res) => {
  try {
    const employeeId = await resolveEmployeeId(req.user);
    const doc = await MarketingProductSnapshot.create({
      ...req.body,
      createdBy: req.body.createdBy || employeeId
    });
    return res.status(201).json({ success: true, data: doc });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to create product snapshot');
  }
};

export const getProductSnapshots = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {};
    if (!isMarketingLeadUser(req.user)) {
      const empId = await resolveEmployeeId(req.user);
      Object.assign(filter, buildStaffOwnFilter(empId, ['createdBy']));
    }
    if (req.query.priority) filter.priority = req.query.priority;

    const searchFilter = buildSearchFilter(req.query.search, [
      'productCode',
      'productName',
      'productDescription'
    ]);
    if (searchFilter) Object.assign(filter, searchFilter);

    const [items, total] = await Promise.all([
      MarketingProductSnapshot.find(filter)
        .populate('createdBy', EMP_SELECT)
        .sort({ snapshotDate: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit),
      MarketingProductSnapshot.countDocuments(filter)
    ]);

    return res.json({
      success: true,
      data: items,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to fetch product snapshots');
  }
};

export const getProductSnapshotById = async (req, res) => {
  try {
    const doc = await MarketingProductSnapshot.findById(req.params.id).populate(
      'createdBy',
      EMP_SELECT
    );
    if (!doc) return res.status(404).json({ success: false, message: 'Product snapshot not found' });
    if (!(await assertStaffOwnership(doc, req, res, ['createdBy']))) return;
    return res.json({ success: true, data: doc });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to fetch product snapshot');
  }
};

export const updateProductSnapshot = async (req, res) => {
  try {
    const existing = await MarketingProductSnapshot.findById(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: 'Product snapshot not found' });
    if (!(await assertStaffOwnership(existing, req, res, ['createdBy']))) return;
    const doc = await MarketingProductSnapshot.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });
    return res.json({ success: true, data: doc });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to update product snapshot');
  }
};

export const deleteProductSnapshot = async (req, res) => {
  try {
    const doc = await MarketingProductSnapshot.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: 'Product snapshot not found' });
    return res.json({ success: true, message: 'Product snapshot deleted' });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to delete product snapshot');
  }
};

// ==========================================
// 10. Tender
// ==========================================
export const createTender = async (req, res) => {
  try {
    const employeeId = await resolveEmployeeId(req.user);
    const tenderCode =
      req.body.tenderCode || (await generateMarketingNumber(Tender, 'tenderCode', 'MKT-TND'));

    const doc = await Tender.create({
      ...req.body,
      tenderCode,
      createdBy: req.body.createdBy || employeeId
    });
    await syncMarketingEvidence({ entityType: 'Tender', doc, body: req.body, user: req.user });
    return res.status(201).json({ success: true, data: doc });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to create tender');
  }
};

export const getTenders = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {};
    if (!isMarketingLeadUser(req.user)) {
      const empId = await resolveEmployeeId(req.user);
      Object.assign(filter, buildStaffOwnFilter(empId, ['createdBy', 'requestedBy']));
    }
    if (req.query.status) filter.status = req.query.status;
    if (req.query.approvalStatus) filter.approvalStatus = req.query.approvalStatus;
    if (req.query.purchaseApproved !== undefined) {
      filter.purchaseApproved = req.query.purchaseApproved === 'true';
    }

    const searchFilter = buildSearchFilter(req.query.search, [
      'tenderCode',
      'tenderReferenceNumber',
      'title',
      'organizationName',
      'tenderSource'
    ]);
    if (searchFilter) Object.assign(filter, searchFilter);

    const [items, total] = await Promise.all([
      Tender.find(filter)
        .populate('createdBy requestedBy reviewedBy', EMP_SELECT)
        .populate('evidenceId')
        .sort({ entryDate: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Tender.countDocuments(filter)
    ]);

    return res.json({
      success: true,
      data: items,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to fetch tenders');
  }
};

export const getTenderById = async (req, res) => {
  try {
    const doc = await Tender.findById(req.params.id)
      .populate('createdBy requestedBy reviewedBy', EMP_SELECT)
      .populate('approvalHistory.actionBy', EMP_SELECT)
      .populate('comments.sender', EMP_SELECT)
      .populate('evidenceId');
    if (!doc) return res.status(404).json({ success: false, message: 'Tender not found' });
    if (!(await assertStaffOwnership(doc, req, res, ['createdBy', 'requestedBy']))) return;
    return res.json({ success: true, data: doc });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to fetch tender');
  }
};

export const updateTender = async (req, res) => {
  try {
    const existing = await Tender.findById(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: 'Tender not found' });
    if (!(await assertStaffOwnership(existing, req, res, ['createdBy', 'requestedBy']))) return;
    const doc = await Tender.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });
    await syncMarketingEvidence({ entityType: 'Tender', doc, body: req.body, user: req.user });
    return res.json({ success: true, data: doc });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to update tender');
  }
};

export const processTenderApproval = async (req, res) => {
  try {
    const doc = await Tender.findById(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: 'Tender not found' });

    const { action = 'requested', comment, attachments, purchaseApproved } = req.body || {};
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

    if (typeof purchaseApproved === 'boolean') {
      doc.purchaseApproved = purchaseApproved;
    } else if (action === 'approved') {
      doc.purchaseApproved = true;
    }

    if (['requested', 'approved'].includes(action)) {
      doc.status = action;
    } else if (action === 'resubmitted') {
      doc.status = 'pending';
    }

    await doc.save();
    return res.json({ success: true, data: doc });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to process tender approval');
  }
};

export const updateTenderStatus = async (req, res) => {
  try {
    const { status } = req.body || {};
    const doc = await Tender.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, runValidators: true }
    );
    if (!doc) return res.status(404).json({ success: false, message: 'Tender not found' });
    await syncMarketingEvidence({ entityType: 'Tender', doc, body: req.body, user: req.user });
    return res.json({ success: true, data: doc });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to update tender status');
  }
};

export const deleteTender = async (req, res) => {
  try {
    const doc = await Tender.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: 'Tender not found' });
    return res.json({ success: true, message: 'Tender deleted' });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to delete tender');
  }
};

export const addTenderComment = async (req, res) => {
  try {
    const doc = await Tender.findById(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: 'Tender not found' });
    return addChatCommentToDoc({ doc, req, res });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to add tender comment');
  }
};

export const editTenderComment = async (req, res) => {
  try {
    const doc = await Tender.findById(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: 'Tender not found' });
    return editChatCommentOnDoc({ doc, commentId: req.params.commentId, req, res });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to edit tender comment');
  }
};

// ==========================================
// 11. TenderCPORecord
// ==========================================
export const createTenderCPO = async (req, res) => {
  try {
    const employeeId = await resolveEmployeeId(req.user);
    const recordNumber =
      req.body.recordNumber ||
      (await generateMarketingNumber(TenderCPORecord, 'recordNumber', 'MKT-CPO'));

    const doc = await TenderCPORecord.create({
      ...req.body,
      recordNumber,
      createdBy: req.body.createdBy || employeeId
    });
    return res.status(201).json({ success: true, data: doc });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to create CPO record');
  }
};

export const getTenderCPOs = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {};
    if (!isMarketingLeadUser(req.user)) {
      const empId = await resolveEmployeeId(req.user);
      Object.assign(filter, buildStaffOwnFilter(empId, ['createdBy']));
    }
    if (req.query.tenderID) filter.tenderID = req.query.tenderID;
    if (req.query.status) filter.status = req.query.status;

    const searchFilter = buildSearchFilter(req.query.search, [
      'recordNumber',
      'tenderReferenceNumber',
      'organizationName',
      'cpoNumber',
      'bankName'
    ]);
    if (searchFilter) Object.assign(filter, searchFilter);

    const [items, total] = await Promise.all([
      TenderCPORecord.find(filter)
        .populate('createdBy', EMP_SELECT)
        .populate('tenderID', 'tenderCode title tenderReferenceNumber status')
        .sort({ recordDate: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit),
      TenderCPORecord.countDocuments(filter)
    ]);

    return res.json({
      success: true,
      data: items,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to fetch CPO records');
  }
};

export const getTenderCPOById = async (req, res) => {
  try {
    const doc = await TenderCPORecord.findById(req.params.id)
      .populate('createdBy', EMP_SELECT)
      .populate('tenderID', 'tenderCode title tenderReferenceNumber status');
    if (!doc) return res.status(404).json({ success: false, message: 'CPO record not found' });
    if (!(await assertStaffOwnership(doc, req, res, ['createdBy']))) return;
    return res.json({ success: true, data: doc });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to fetch CPO record');
  }
};

export const updateTenderCPO = async (req, res) => {
  try {
    const existing = await TenderCPORecord.findById(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: 'CPO record not found' });
    if (!(await assertStaffOwnership(existing, req, res, ['createdBy']))) return;
    const doc = await TenderCPORecord.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });
    return res.json({ success: true, data: doc });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to update CPO record');
  }
};

export const updateTenderCPOStatus = async (req, res) => {
  try {
    const { status } = req.body || {};
    const doc = await TenderCPORecord.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, runValidators: true }
    );
    if (!doc) return res.status(404).json({ success: false, message: 'CPO record not found' });
    return res.json({ success: true, data: doc });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to update CPO status');
  }
};

export const deleteTenderCPO = async (req, res) => {
  try {
    const doc = await TenderCPORecord.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: 'CPO record not found' });
    return res.json({ success: true, message: 'CPO record deleted' });
  } catch (err) {
    return handleMarketingError(res, err, 'Failed to delete CPO record');
  }
};
