import ITAsset from '../models/ITAsset.js';
import ITAssetMaintenance from '../models/ITAssetMaintenance.js';
import ITServiceRequest from '../models/ITServiceRequest.js';
import Employee from '../models/Employee.js';
import '../models/Supplier.js';
import '../models/AssetRegister.js';
import {
  IT_ASSET_STATUS_ENUM,
  IT_ASSET_TYPE_ENUM,
  IT_ASSET_CONDITION_ENUM,
  IT_DISPOSAL_METHOD_ENUM,
  IT_MAINTENANCE_STATUS_ENUM
} from '../constants/itEnums.js';
import {
  escapeRegex,
  isValidObjectId,
  isITTeamMember,
  isITApprover,
  canViewConfidentialIT,
  sanitizeITAttachments,
  generateAssetTag,
  generateMaintenanceNo,
  recordITAuditLog
} from '../services/itService.js';

const populateAssetQuery = (query) =>
  query
    .populate('assignedToEmployeeId', 'name employeeNumber department')
    .populate('supplierId', 'name supplierCode')
    .populate('assetRegisterId', 'assetCode name status')
    .populate('originRequestId', 'requestNo title')
    .populate('assignmentHistory.fromEmployeeId', 'name employeeNumber')
    .populate('assignmentHistory.toEmployeeId', 'name employeeNumber')
    .populate('assignmentHistory.performedBy', 'email roles')
    .populate('disposal.approvedBy', 'email roles');

/**
 * @desc    List IT assets (employees see their assigned devices; IT team sees full catalog)
 * @route   GET /api/it/assets
 * @access  Private (Authenticated)
 */
export const getITAssets = async (req, res) => {
  try {
    const {
      assetType,
      status,
      department,
      expiringWithinDays,
      search,
      page = 1,
      limit = 30
    } = req.query;

    const query = {};
    const isTeam = isITTeamMember(req.user) || isITApprover(req.user);

    if (!isTeam) {
      const emp = await Employee.findOne({ user: req.user._id }).select('_id').lean();
      if (!emp) {
        return res.status(200).json({ success: true, total: 0, page: 1, pages: 0, data: [] });
      }
      query.assignedToEmployeeId = emp._id;
    } else if (!canViewConfidentialIT(req.user)) {
      query.isSecuritySensitive = { $ne: true };
    }

    if (assetType && IT_ASSET_TYPE_ENUM.includes(assetType)) {
      query.assetType = assetType;
    }
    if (status && IT_ASSET_STATUS_ENUM.includes(status)) {
      query.status = status;
    }
    if (department && String(department).trim()) {
      query.assignedDepartment = new RegExp(escapeRegex(String(department).trim()), 'i');
    }
    if (expiringWithinDays) {
      const days = Math.max(1, parseInt(expiringWithinDays, 10) || 30);
      const now = new Date();
      const cutoff = new Date(now.getTime() + days * 86400_000);
      query['warranty.endDate'] = { $gte: now, $lte: cutoff };
    }
    if (search && String(search).trim()) {
      const regex = new RegExp(escapeRegex(String(search).trim()), 'i');
      query.$or = [
        { assetTag: regex },
        { name: regex },
        { brand: regex },
        { model: regex },
        { serialNumber: regex },
        { 'specifications.hostname': regex }
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 30));

    const [total, assets] = await Promise.all([
      ITAsset.countDocuments(query),
      populateAssetQuery(
        ITAsset.find(query)
          .sort({ updatedAt: -1 })
          .skip((pageNum - 1) * limitNum)
          .limit(limitNum)
      ).lean()
    ]);

    return res.status(200).json({
      success: true,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      data: assets
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Get single IT asset with maintenance & linked request history
 * @route   GET /api/it/assets/:id
 * @access  Private (Assignee or IT Team)
 */
export const getITAssetById = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid IT asset ID' });
    }

    const asset = await populateAssetQuery(ITAsset.findById(req.params.id)).lean();
    if (!asset) {
      return res.status(404).json({ success: false, message: 'IT asset not found' });
    }

    const isTeam = isITTeamMember(req.user) || isITApprover(req.user);
    if (!isTeam) {
      const emp = await Employee.findOne({ user: req.user._id }).select('_id').lean();
      if (!emp || String(asset.assignedToEmployeeId?._id || asset.assignedToEmployeeId) !== String(emp._id)) {
        return res.status(403).json({ success: false, message: 'Not authorized to view this IT asset' });
      }
    } else if (asset.isSecuritySensitive && !canViewConfidentialIT(req.user)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view security-sensitive infrastructure asset details'
      });
    }

    const [maintenanceLogs, linkedRequests] = await Promise.all([
      ITAssetMaintenance.find({ assetId: asset._id })
        .sort({ createdAt: -1 })
        .limit(20)
        .populate('performedByUserId', 'email roles')
        .lean(),
      ITServiceRequest.find({
        assetId: asset._id,
        ...(canViewConfidentialIT(req.user) ? {} : { isConfidential: false })
      })
        .sort({ requestDate: -1 })
        .limit(20)
        .select('requestNo title category subcategory status priority requestDate')
        .lean()
    ]);

    return res.status(200).json({
      success: true,
      data: {
        ...asset,
        maintenanceLogs,
        linkedRequests
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Register a new IT Asset
 * @route   POST /api/it/assets
 * @access  Private (IT_TEAM_ROLES)
 */
export const createITAsset = async (req, res) => {
  try {
    const {
      assetTag,
      name,
      assetType,
      brand = '',
      model = '',
      serialNumber,
      status = 'in_stock',
      condition = 'new',
      assignedToEmployeeId = null,
      assignedDepartment = '',
      branch = '',
      physicalLocation = '',
      specifications = {},
      isSecuritySensitive = false,
      purchaseDate = null,
      purchaseCost = 0,
      supplierId = null,
      assetRegisterId = null,
      stockItemId = null,
      originRequestId = null,
      warranty = {},
      attachments = [],
      notes = ''
    } = req.body;

    if (!name || !assetType) {
      return res.status(400).json({ success: false, message: 'name and assetType are required' });
    }

    const finalTag = assetTag ? String(assetTag).trim().toUpperCase() : await generateAssetTag();

    let resolvedStatus = status;
    let resolvedDepartment = String(assignedDepartment || '').trim();
    const assignmentHistory = [];
    let assignedAt = null;

    if (assignedToEmployeeId) {
      if (!isValidObjectId(assignedToEmployeeId)) {
        return res.status(400).json({ success: false, message: 'Invalid assignedToEmployeeId' });
      }
      const emp = await Employee.findById(assignedToEmployeeId).select('department').lean();
      if (!emp) {
        return res.status(404).json({ success: false, message: 'Assigned employee not found' });
      }
      resolvedStatus = 'in_use';
      resolvedDepartment = resolvedDepartment || emp.department || '';
      assignedAt = new Date();
      assignmentHistory.push({
        action: 'assigned',
        toEmployeeId: assignedToEmployeeId,
        toDepartment: resolvedDepartment,
        conditionAtHandover: IT_ASSET_CONDITION_ENUM.includes(condition) ? condition : 'good',
        relatedRequestId: originRequestId || null,
        performedBy: req.user._id,
        notes: 'Initial asset registration assignment'
      });
    }

    const asset = await ITAsset.create({
      assetTag: finalTag,
      name: String(name).trim(),
      assetType,
      brand,
      model,
      serialNumber: serialNumber ? String(serialNumber).trim() : undefined,
      status: resolvedStatus,
      condition,
      assignedToEmployeeId: assignedToEmployeeId || null,
      assignedDepartment: resolvedDepartment,
      branch,
      physicalLocation,
      assignedAt,
      specifications,
      isSecuritySensitive: Boolean(isSecuritySensitive),
      purchaseDate,
      purchaseCost,
      supplierId: supplierId || null,
      assetRegisterId: assetRegisterId || null,
      stockItemId: stockItemId || null,
      originRequestId: originRequestId || null,
      warranty,
      assignmentHistory,
      attachments: sanitizeITAttachments(attachments, req.user._id),
      notes,
      createdBy: req.user._id
    });

    await recordITAuditLog({
      entityType: 'ITAsset',
      entityId: asset._id,
      entityCode: asset.assetTag,
      action: 'asset_registered',
      actorId: req.user._id,
      isSecuritySensitive: asset.isSecuritySensitive,
      newValues: { assetType: asset.assetType, status: asset.status, serialNumber: asset.serialNumber },
      req,
      summary: `Registered IT asset ${asset.assetTag} (${asset.name})`
    });

    const populated = await populateAssetQuery(ITAsset.findById(asset._id));
    return res.status(201).json({
      success: true,
      message: 'IT asset registered successfully',
      data: populated
    });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Update IT Asset metadata / specs / warranty
 * @route   PUT /api/it/assets/:id
 * @access  Private (IT_TEAM_ROLES)
 */
export const updateITAsset = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid IT asset ID' });
    }

    const asset = await ITAsset.findById(req.params.id);
    if (!asset) {
      return res.status(404).json({ success: false, message: 'IT asset not found' });
    }

    if (asset.isSecuritySensitive && !canViewConfidentialIT(req.user)) {
      return res.status(403).json({
        success: false,
        message: 'Only security-authorized IT personnel can update security-sensitive assets'
      });
    }

    const editableFields = [
      'name',
      'assetType',
      'brand',
      'model',
      'serialNumber',
      'condition',
      'assignedDepartment',
      'branch',
      'physicalLocation',
      'specifications',
      'isSecuritySensitive',
      'purchaseDate',
      'purchaseCost',
      'supplierId',
      'assetRegisterId',
      'stockItemId',
      'warranty',
      'notes'
    ];

    editableFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        asset[field] = req.body[field];
      }
    });
    if (req.body.attachments !== undefined) {
      asset.attachments = sanitizeITAttachments(req.body.attachments, req.user._id);
    }
    asset.updatedBy = req.user._id;

    await asset.save();

    await recordITAuditLog({
      entityType: 'ITAsset',
      entityId: asset._id,
      entityCode: asset.assetTag,
      action: 'asset_updated',
      actorId: req.user._id,
      isSecuritySensitive: asset.isSecuritySensitive,
      req,
      summary: `Updated IT asset ${asset.assetTag}`
    });

    const populated = await populateAssetQuery(ITAsset.findById(asset._id));
    return res.status(200).json({
      success: true,
      message: 'IT asset updated',
      data: populated
    });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Assign, transfer, or return an IT Asset
 * @route   POST /api/it/assets/:id/transfer
 * @access  Private (IT_TEAM_ROLES)
 */
export const transferOrReturnITAsset = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid IT asset ID' });
    }

    const {
      action,
      toEmployeeId = null,
      toDepartment = '',
      condition = null,
      relatedRequestId = null,
      notes = ''
    } = req.body;

    if (!['assigned', 'transferred', 'returned'].includes(action)) {
      return res.status(400).json({
        success: false,
        message: "action must be 'assigned', 'transferred', or 'returned'"
      });
    }

    const asset = await ITAsset.findById(req.params.id);
    if (!asset) {
      return res.status(404).json({ success: false, message: 'IT asset not found' });
    }
    if (asset.status === 'disposed') {
      return res.status(400).json({ success: false, message: 'Disposed assets cannot be reassigned' });
    }

    const prevEmployeeId = asset.assignedToEmployeeId || null;
    const prevDepartment = asset.assignedDepartment || '';
    const handoverCondition = IT_ASSET_CONDITION_ENUM.includes(condition) ? condition : asset.condition;

    if (action === 'returned') {
      asset.assignedToEmployeeId = null;
      asset.assignedDepartment = toDepartment || '';
      asset.assignedAt = null;
      asset.status = 'returned';
      asset.condition = handoverCondition;
      asset.assignmentHistory.push({
        action: 'returned',
        fromEmployeeId: prevEmployeeId,
        toEmployeeId: null,
        fromDepartment: prevDepartment,
        toDepartment: 'IT Inventory',
        conditionAtHandover: handoverCondition,
        relatedRequestId: relatedRequestId && isValidObjectId(relatedRequestId) ? relatedRequestId : null,
        performedBy: req.user._id,
        notes
      });
    } else {
      if (!toEmployeeId || !isValidObjectId(toEmployeeId)) {
        return res.status(400).json({ success: false, message: 'Valid toEmployeeId is required' });
      }
      const emp = await Employee.findById(toEmployeeId).select('department').lean();
      if (!emp) {
        return res.status(404).json({ success: false, message: 'Target employee not found' });
      }
      const nextDept = String(toDepartment || emp.department || '').trim();
      asset.assignedToEmployeeId = toEmployeeId;
      asset.assignedDepartment = nextDept;
      asset.assignedAt = new Date();
      asset.status = 'in_use';
      asset.condition = handoverCondition;
      asset.assignmentHistory.push({
        action,
        fromEmployeeId: prevEmployeeId,
        toEmployeeId,
        fromDepartment: prevDepartment,
        toDepartment: nextDept,
        conditionAtHandover: handoverCondition,
        relatedRequestId: relatedRequestId && isValidObjectId(relatedRequestId) ? relatedRequestId : null,
        performedBy: req.user._id,
        notes
      });
    }

    asset.updatedBy = req.user._id;
    await asset.save();

    await recordITAuditLog({
      entityType: 'ITAsset',
      entityId: asset._id,
      entityCode: asset.assetTag,
      action: `asset_${action}`,
      actorId: req.user._id,
      isSecuritySensitive: asset.isSecuritySensitive,
      previousValues: { assignedToEmployeeId: prevEmployeeId, department: prevDepartment },
      newValues: {
        assignedToEmployeeId: asset.assignedToEmployeeId,
        department: asset.assignedDepartment,
        status: asset.status
      },
      req,
      summary: `${asset.assetTag} ${action}`
    });

    const populated = await populateAssetQuery(ITAsset.findById(asset._id));
    return res.status(200).json({
      success: true,
      message: `IT asset ${action} successfully`,
      data: populated
    });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Dispose of a damaged or obsolete IT Asset
 * @route   POST /api/it/assets/:id/dispose
 * @access  Private (IT_APPROVER_ROLES)
 */
export const disposeITAsset = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid IT asset ID' });
    }

    const { method = 'scrapped', reason, requestId = null } = req.body;
    if (!IT_DISPOSAL_METHOD_ENUM.includes(method)) {
      return res.status(400).json({ success: false, message: 'Invalid disposal method' });
    }
    if (!reason || !String(reason).trim()) {
      return res.status(400).json({ success: false, message: 'Disposal reason is required' });
    }

    const asset = await ITAsset.findById(req.params.id);
    if (!asset) {
      return res.status(404).json({ success: false, message: 'IT asset not found' });
    }
    if (asset.status === 'disposed') {
      return res.status(400).json({ success: false, message: 'Asset is already disposed' });
    }

    const prevEmployeeId = asset.assignedToEmployeeId || null;
    const prevDept = asset.assignedDepartment || '';
    const now = new Date();

    asset.assignmentHistory.push({
      action: 'disposed',
      fromEmployeeId: prevEmployeeId,
      toEmployeeId: null,
      fromDepartment: prevDept,
      toDepartment: '',
      conditionAtHandover: 'obsolete',
      relatedRequestId: requestId && isValidObjectId(requestId) ? requestId : null,
      performedBy: req.user._id,
      notes: String(reason).trim(),
      actionDate: now
    });

    asset.assignedToEmployeeId = null;
    asset.assignedDepartment = '';
    asset.assignedAt = null;
    asset.status = 'disposed';
    asset.condition = 'obsolete';
    asset.disposal = {
      isDisposed: true,
      disposedDate: now,
      method,
      reason: String(reason).trim(),
      approvedBy: req.user._id,
      requestId: requestId && isValidObjectId(requestId) ? requestId : null
    };
    asset.updatedBy = req.user._id;

    await asset.save();

    await recordITAuditLog({
      entityType: 'ITAsset',
      entityId: asset._id,
      entityCode: asset.assetTag,
      action: 'asset_disposed',
      actorId: req.user._id,
      isSecuritySensitive: asset.isSecuritySensitive,
      previousValues: { status: 'active' },
      newValues: { status: 'disposed', method, reason: asset.disposal.reason },
      req,
      summary: `Disposed IT asset ${asset.assetTag} (${method})`
    });

    const populated = await populateAssetQuery(ITAsset.findById(asset._id));
    return res.status(200).json({
      success: true,
      message: 'IT asset marked as disposed',
      data: populated
    });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

/**
 * @desc    List IT Asset Maintenance & Checkup logs
 * @route   GET /api/it/maintenance
 * @access  Private (IT_TEAM_ROLES)
 */
export const getITMaintenanceLogs = async (req, res) => {
  try {
    const { assetId, maintenanceType, status, page = 1, limit = 30 } = req.query;
    const query = {};
    if (assetId && isValidObjectId(assetId)) query.assetId = assetId;
    if (maintenanceType) query.maintenanceType = maintenanceType;
    if (status && IT_MAINTENANCE_STATUS_ENUM.includes(status)) query.status = status;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 30));

    const [total, logs] = await Promise.all([
      ITAssetMaintenance.countDocuments(query),
      ITAssetMaintenance.find(query)
        .sort({ scheduledDate: -1, createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .populate('assetId', 'assetTag name assetType status')
        .populate('serviceRequestId', 'requestNo title status')
        .populate('performedByUserId', 'email roles')
        .lean()
    ]);

    return res.status(200).json({
      success: true,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      data: logs
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Create an IT Asset Maintenance / Checkup log
 * @route   POST /api/it/maintenance
 * @access  Private (IT_TEAM_ROLES)
 */
export const createITMaintenanceLog = async (req, res) => {
  try {
    const {
      assetId,
      serviceRequestId = null,
      maintenanceType,
      summary,
      workPerformed = '',
      partsReplaced = '',
      cost = 0,
      vendorName = '',
      performedByUserId = null,
      scheduledDate = new Date(),
      completedDate = null,
      nextCheckupDate = null,
      status = 'scheduled',
      attachments = []
    } = req.body;

    if (!assetId || !isValidObjectId(assetId)) {
      return res.status(400).json({ success: false, message: 'Valid assetId is required' });
    }
    const asset = await ITAsset.findById(assetId);
    if (!asset) {
      return res.status(404).json({ success: false, message: 'IT asset not found' });
    }

    const maintenanceNo = await generateMaintenanceNo();
    const log = await ITAssetMaintenance.create({
      maintenanceNo,
      assetId: asset._id,
      serviceRequestId: serviceRequestId && isValidObjectId(serviceRequestId) ? serviceRequestId : null,
      maintenanceType,
      summary,
      workPerformed,
      partsReplaced,
      cost,
      vendorName,
      performedByUserId:
        performedByUserId && isValidObjectId(performedByUserId) ? performedByUserId : req.user._id,
      scheduledDate,
      completedDate: status === 'completed' ? completedDate || new Date() : completedDate,
      nextCheckupDate,
      status,
      attachments: sanitizeITAttachments(attachments, req.user._id),
      createdBy: req.user._id
    });

    if (status === 'in_progress' && asset.status !== 'disposed') {
      asset.status = 'maintenance';
      asset.updatedBy = req.user._id;
      await asset.save();
    } else if (status === 'completed' && asset.status === 'maintenance') {
      asset.status = asset.assignedToEmployeeId ? 'in_use' : 'in_stock';
      asset.updatedBy = req.user._id;
      await asset.save();
    }

    await recordITAuditLog({
      entityType: 'ITAssetMaintenance',
      entityId: log._id,
      entityCode: log.maintenanceNo,
      action: 'maintenance_logged',
      actorId: req.user._id,
      isSecuritySensitive: asset.isSecuritySensitive,
      newValues: { assetTag: asset.assetTag, maintenanceType, status },
      req,
      summary: `${log.maintenanceNo} for ${asset.assetTag}: ${summary}`
    });

    const populated = await ITAssetMaintenance.findById(log._id)
      .populate('assetId', 'assetTag name assetType status')
      .populate('serviceRequestId', 'requestNo title status')
      .populate('performedByUserId', 'email roles');

    return res.status(201).json({
      success: true,
      message: 'IT maintenance log created',
      data: populated
    });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Update an IT Asset Maintenance log
 * @route   PATCH /api/it/maintenance/:id
 * @access  Private (IT_TEAM_ROLES)
 */
export const updateITMaintenanceLog = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid maintenance ID' });
    }

    const log = await ITAssetMaintenance.findById(req.params.id);
    if (!log) {
      return res.status(404).json({ success: false, message: 'Maintenance log not found' });
    }

    const editable = [
      'maintenanceType',
      'summary',
      'workPerformed',
      'partsReplaced',
      'cost',
      'vendorName',
      'performedByUserId',
      'scheduledDate',
      'completedDate',
      'nextCheckupDate',
      'status'
    ];

    editable.forEach((field) => {
      if (req.body[field] !== undefined) log[field] = req.body[field];
    });
    if (req.body.attachments !== undefined) {
      log.attachments = sanitizeITAttachments(req.body.attachments, req.user._id);
    }
    if (log.status === 'completed' && !log.completedDate) {
      log.completedDate = new Date();
    }
    log.updatedBy = req.user._id;
    await log.save();

    const asset = await ITAsset.findById(log.assetId);
    if (asset && asset.status !== 'disposed') {
      if (log.status === 'in_progress') {
        asset.status = 'maintenance';
        asset.updatedBy = req.user._id;
        await asset.save();
      } else if (log.status === 'completed' && asset.status === 'maintenance') {
        asset.status = asset.assignedToEmployeeId ? 'in_use' : 'in_stock';
        asset.updatedBy = req.user._id;
        await asset.save();
      }
    }

    const populated = await ITAssetMaintenance.findById(log._id)
      .populate('assetId', 'assetTag name assetType status')
      .populate('serviceRequestId', 'requestNo title status')
      .populate('performedByUserId', 'email roles');

    return res.status(200).json({
      success: true,
      message: 'IT maintenance log updated',
      data: populated
    });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};
