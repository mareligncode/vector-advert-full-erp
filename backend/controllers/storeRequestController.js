import StaffRequest from '../models/StaffRequest.js';
import StockItem from '../models/StockItem.js';
import StoreIssueVoucher from '../models/StoreIssueVoucher.js';
import Employee from '../models/Employee.js';
import StaffReturn from '../models/StaffReturn.js';
import GRVReturn from '../models/GRVReturn.js';
import SIVWaste from '../models/SIVWaste.js';
import StockBalance from '../models/StockBalance.js';
import StockMovement from '../models/StockMovement.js';
import {
  generateCode,
  reserveStockForRequest,
  processSIVIssuance,
  withTransaction
} from '../utils/inventoryService.js';
import { attachFilesToEvidence, getEvidenceForEntity } from '../utils/evidenceHelper.js';
import { ROLES, MANAGEMENT_ROLES } from '../constants/roles.js';

// ==========================================
// 1. Staff Requisitions (Office & Workshop)
// ==========================================

export const getStaffRequests = async (req, res) => {
  try {
    const { requestType, approvalStatus, issuedStatus, requestedBy, page = 1, limit = 50 } = req.query;
    const query = {};

    const privilegedRoles = [ROLES.STOREKEEPER, ...MANAGEMENT_ROLES];
    const isPrivileged = req.user?.roles?.some((r) => privilegedRoles.includes(r));

    if (!isPrivileged) {
      query.requestedBy = req.user._id;
    } else if (requestedBy) {
      query.requestedBy = requestedBy;
    }

    if (requestType) query.requestType = requestType;
    if (approvalStatus) query.approvalStatus = approvalStatus;
    if (issuedStatus) query.issuedStatus = issuedStatus;

    const total = await StaffRequest.countDocuments(query);
    const requests = await StaffRequest.find(query)
      .populate('requestedBy', 'email employeeNumber')
      .populate('approvedBy', 'email')
      .populate('warehouseId', 'name code')
      .populate('items.stockItemId', 'name code unit baseUnit multiplier multiplierNumerator multiplierDenominator')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    res.json({
      success: true,
      count: requests.length,
      total,
      page: Number(page),
      pages: Math.ceil(total / limit),
      data: requests
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getStaffRequestById = async (req, res) => {
  try {
    const request = await StaffRequest.findById(req.params.id)
      .populate('requestedBy', 'email employeeNumber')
      .populate('approvedBy', 'email')
      .populate('warehouseId', 'name code')
      .populate('items.stockItemId');

    if (!request) {
      return res.status(404).json({ success: false, message: 'Request not found' });
    }

    const evidence = await getEvidenceForEntity('StaffRequest', request._id);

    res.json({
      success: true,
      data: {
        ...request.toObject(),
        evidence: evidence?.attachments || []
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createStaffRequest = async (req, res) => {
  try {
    const {
      requestType = 'office',
      jobOrderId,
      departmentId,
      workshopId,
      warehouseId,
      requiredDate,
      purpose,
      items = [],
      notes = '',
      attachments = []
    } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one item is required in the requisition'
      });
    }

    const requestCode = await generateCode('REQ', StaffRequest, 'requestCode');

    // Fetch authoritative StockItems to guarantee accurate multiplier & dual-unit conversion
    const stockItemIds = items.map((it) => it.stockItemId).filter(Boolean);
    const stockDocs = await StockItem.find({ _id: { $in: stockItemIds } }).lean();
    const stockMap = new Map(stockDocs.map((s) => [String(s._id), s]));

    let totalRequestedQuantity = 0;
    let totalRequestedTotalQuantity = 0;

    const formattedItems = items.map((item) => {
      const stock = stockMap.get(String(item.stockItemId));
      const multNum = stock?.multiplierNumerator ?? Number(item.multiplierNumerator) ?? 1;
      const multDen = stock?.multiplierDenominator ?? Number(item.multiplierDenominator) ?? 1;
      const multiplier =
        stock?.multiplier ||
        (multDen !== 0 ? Number((multNum / multDen).toFixed(6)) : Number(item.multiplier) || 1);

      const unitMode = item.requestUnitType === 'base' ? 'base' : 'package';
      let requestedQty = 0;
      let requestedTotal = 0;

      if (unitMode === 'base') {
        const baseQty = Number(item.requestedTotalQuantity ?? item.inputQuantity ?? item.requestedQuantity) || 0;
        requestedTotal = Number(baseQty.toFixed(4));
        requestedQty = multiplier > 0 ? Number((baseQty / multiplier).toFixed(4)) : requestedTotal;
      } else {
        const pkgQty = Number(item.requestedQuantity ?? item.inputQuantity) || 0;
        requestedQty = Number(pkgQty.toFixed(4));
        requestedTotal = Number((pkgQty * multiplier).toFixed(4));
      }

      totalRequestedQuantity += requestedQty;
      totalRequestedTotalQuantity += requestedTotal;

      return {
        ...item,
        itemCode: stock?.code || item.itemCode,
        itemName: stock?.name || item.itemName,
        unit: stock?.unit || item.unit,
        baseUnit: stock?.baseUnit || item.baseUnit,
        multiplierNumerator: multNum,
        multiplierDenominator: multDen,
        multiplier,
        requestedQuantity: requestedQty,
        requestedTotalQuantity: requestedTotal,
        approvedQuantity: 0,
        approvedTotalQuantity: 0,
        issuedQuantity: 0,
        issuedTotalQuantity: 0,
        approvalStatus: 'pending'
      };
    });

    const staffRequest = new StaffRequest({
      requestCode,
      requestType,
      jobOrderId: requestType === 'workshop' && jobOrderId ? jobOrderId : null,
      requestedBy: req.user._id,
      departmentId: departmentId || null,
      workshopId: requestType === 'workshop' ? workshopId : null,
      warehouseId,
      requiredDate,
      purpose,
      items: formattedItems,
      totalItems: formattedItems.length,
      totalRequestedQuantity,
      totalRequestedTotalQuantity,
      approvalStatus: 'pending',
      issuedStatus: 'unissued',
      notes
    });

    await staffRequest.save();

    // Universal Evidence Table Integration
    if (attachments.length > 0 || req.files?.length > 0) {
      const filesToAttach = req.files?.length > 0 ? req.files : attachments;
      await attachFilesToEvidence({
        entityType: 'StaffRequest',
        entityId: staffRequest._id,
        files: filesToAttach,
        user: req.user,
        title: `Requisition ${staffRequest.requestCode} Job Blueprint/Design`,
        description: staffRequest.purpose
      });
    }

    res.status(201).json({
      success: true,
      message: 'Requisition submitted successfully',
      data: staffRequest
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const approveStaffRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const { items = [], approvalComment, comments, notes } = req.body || {};

    const staffRequest = await StaffRequest.findById(id);
    if (!staffRequest) {
      return res.status(404).json({ success: false, message: 'Request not found' });
    }

    if (staffRequest.approvalStatus === 'approved') {
      return res.status(400).json({ success: false, message: 'Already approved' });
    }

    let totalApprovedQuantity = 0;
    let totalApprovedTotalQuantity = 0;

    // Apply item-level approval quantities
    if (items && items.length > 0) {
      for (const itemInput of items) {
        const target = staffRequest.items.id(itemInput._id);
        if (target) {
          const parsed = Number(itemInput.approvedQuantity);
          const rawApproved = Number.isFinite(parsed) ? parsed : Number(target.requestedQuantity) || 0;
          if (rawApproved < 0 || rawApproved > Number(target.requestedQuantity || 0) + 0.0001) {
            return res.status(400).json({
              success: false,
              message: `Allowed quantity for "${target.itemName || 'item'}" must be between 0 and ${target.requestedQuantity}.`
            });
          }
          const approvedQty = Number(rawApproved.toFixed(4));
          const multiplier = Number(target.multiplier) || 1;
          target.approvedQuantity = approvedQty;
          target.approvedTotalQuantity = Number((approvedQty * multiplier).toFixed(4));
          target.approvalStatus = itemInput.approvalStatus || (approvedQty > 0 ? 'approved' : 'rejected');
          target.rejectionReason = itemInput.rejectionReason || '';

          if (target.approvalStatus === 'approved') {
            totalApprovedQuantity += approvedQty;
            totalApprovedTotalQuantity += target.approvedTotalQuantity;
          }
        }
      }
    } else {
      // Approve all requested by default
      for (const target of staffRequest.items) {
        target.approvedQuantity = target.requestedQuantity;
        target.approvedTotalQuantity = target.requestedTotalQuantity;
        target.approvalStatus = 'approved';
        totalApprovedQuantity += target.approvedQuantity;
        totalApprovedTotalQuantity += target.approvedTotalQuantity;
      }
    }

    staffRequest.totalApprovedQuantity = totalApprovedQuantity;
    staffRequest.totalApprovedTotalQuantity = totalApprovedTotalQuantity;
    staffRequest.approvalStatus =
      totalApprovedQuantity >= staffRequest.totalRequestedQuantity
        ? 'approved'
        : totalApprovedQuantity > 0
        ? 'partially_approved'
        : 'rejected';
    if (
      staffRequest.approvalStatus === 'partially_approved' &&
      staffRequest.issuedStatus !== 'fully_issued'
    ) {
      staffRequest.issuedStatus = 'partially_issued';
    }
    staffRequest.approvedBy = req.user._id;
    staffRequest.approvedAt = new Date();
    const reviewNote = approvalComment || comments || notes;
    if (reviewNote) {
      staffRequest.approvalComment = reviewNote;
    }

    // Atomic reservation of stock to prevent double-allocation
    await withTransaction(async (session) => {
      if (staffRequest.warehouseId) {
        await reserveStockForRequest({ staffRequest, session });
      }
      const opts = session ? { session } : {};
      await staffRequest.save(opts);
    });

    res.json({
      success: true,
      message: 'Request approved and stock reserved successfully',
      data: staffRequest
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const rejectStaffRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const { rejectionReason: bodyReason, comments } = req.body || {};
    const rejectionReason =
      bodyReason || comments || 'Requisition rejected by Storekeeper / Management';

    const staffRequest = await StaffRequest.findById(id);
    if (!staffRequest) {
      return res.status(404).json({ success: false, message: 'Request not found' });
    }

    staffRequest.approvalStatus = 'rejected';
    staffRequest.rejectionReason = rejectionReason;
    staffRequest.approvedBy = req.user._id;
    staffRequest.approvedAt = new Date();
    await staffRequest.save();

    res.json({
      success: true,
      message: 'Requisition rejected',
      data: staffRequest
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// 2. Store Issue Voucher (SIV) Dispensing
// ==========================================

export const getStoreIssueVouchers = async (req, res) => {
  try {
    const { warehouseId, staffRequestId, page = 1, limit = 50 } = req.query;
    const query = {};

    const privilegedRoles = [ROLES.STOREKEEPER, ...MANAGEMENT_ROLES];
    const isPrivileged = req.user?.roles?.some((r) => privilegedRoles.includes(r));

    if (!isPrivileged) {
      const myEmployee = await Employee.findOne({ user: req.user._id }).select('_id').lean();
      const myRequestIds = await StaffRequest.find({ requestedBy: req.user._id }).distinct('_id');
      const ownershipClauses = [{ receivedBy: req.user._id }];
      if (myEmployee?._id) ownershipClauses.push({ receivedByEmployeeId: myEmployee._id });
      if (myRequestIds.length > 0) ownershipClauses.push({ staffRequestId: { $in: myRequestIds } });
      query.$or = ownershipClauses;
    }

    if (warehouseId) query.warehouseId = warehouseId;
    if (staffRequestId) query.staffRequestId = staffRequestId;

    const total = await StoreIssueVoucher.countDocuments(query);
    const sivs = await StoreIssueVoucher.find(query)
      .populate('staffRequestId', 'requestCode requestType purpose')
      .populate('warehouseId', 'name code')
      .populate('issuedBy', 'email')
      .populate('receivedBy', 'email')
      .populate('receivedByEmployeeId', 'name employeeNumber jobTitle department')
      .populate('items.stockItemId', 'name code unit baseUnit multiplier multiplierNumerator multiplierDenominator')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    res.json({
      success: true,
      count: sivs.length,
      total,
      page: Number(page),
      pages: Math.ceil(total / limit),
      data: sivs
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getStoreIssueVoucherById = async (req, res) => {
  try {
    const siv = await StoreIssueVoucher.findById(req.params.id)
      .populate('staffRequestId')
      .populate('warehouseId')
      .populate('issuedBy', 'email')
      .populate('receivedBy', 'email')
      .populate('receivedByEmployeeId', 'name employeeNumber jobTitle department')
      .populate('items.stockItemId');

    if (!siv) {
      return res.status(404).json({ success: false, message: 'SIV not found' });
    }

    const evidence = await getEvidenceForEntity('StoreIssueVoucher', siv._id);

    res.json({
      success: true,
      data: {
        ...siv.toObject(),
        evidence: evidence?.attachments || []
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createStoreIssueVoucher = async (req, res) => {
  try {
    const {
      staffRequestId,
      warehouseId,
      receivedBy,
      receivedByEmployeeId,
      issuedToName = '',
      department = '',
      purpose = '',
      items = [],
      notes = '',
      attachments = []
    } = req.body;

    let staffRequest = null;
    if (staffRequestId) {
      staffRequest = await StaffRequest.findById(staffRequestId);
      if (!staffRequest) {
        return res.status(404).json({ success: false, message: 'Staff request not found' });
      }
    }

    const targetWarehouseId = warehouseId || staffRequest?.warehouseId;
    if (!targetWarehouseId) {
      return res.status(400).json({ success: false, message: 'Issuing warehouse is required' });
    }

    if (!items || items.length === 0) {
      return res.status(400).json({ success: false, message: 'At least one item is required to issue' });
    }

    let recipientEmployee = null;
    if (receivedByEmployeeId) {
      recipientEmployee = await Employee.findById(receivedByEmployeeId).lean();
      if (!recipientEmployee) {
        return res.status(404).json({ success: false, message: 'Recipient employee not found' });
      }
    }

    const empFullName = recipientEmployee
      ? [recipientEmployee.name?.first, recipientEmployee.name?.middle, recipientEmployee.name?.last]
          .filter(Boolean)
          .join(' ')
      : '';

    const sivCode = await generateCode('SIV', StoreIssueVoucher, 'sivCode');

    const stockItemIds = items.map((it) => it.stockItemId).filter(Boolean);
    const stockDocs = await StockItem.find({ _id: { $in: stockItemIds } }).lean();
    const stockMap = new Map(stockDocs.map((s) => [String(s._id), s]));

    const reqItemsById = new Map(
      (staffRequest?.items || []).map((ri) => [String(ri._id), ri])
    );
    const reqItemsByStockId = new Map(
      (staffRequest?.items || []).map((ri) => [String(ri.stockItemId), ri])
    );

    let totalQuantity = 0;
    let totalTotalQuantity = 0;

    const formattedItems = items.map((item) => {
      const stock = stockMap.get(String(item.stockItemId));
      const matchedReqItem =
        (item.staffRequestItemId && reqItemsById.get(String(item.staffRequestItemId))) ||
        (item.stockItemId && reqItemsByStockId.get(String(item.stockItemId))) ||
        null;

      const multNum = stock?.multiplierNumerator ?? Number(item.multiplierNumerator) ?? 1;
      const multDen = stock?.multiplierDenominator ?? Number(item.multiplierDenominator) ?? 1;
      const multiplier =
        stock?.multiplier ||
        (multDen !== 0 ? Number((multNum / multDen).toFixed(6)) : Number(item.multiplier) || 1);

      const issuedQty = Number(item.issuedQuantity ?? item.quantity) || 0;
      const issuedTotal = Number((issuedQty * multiplier).toFixed(4));

      totalQuantity += issuedQty;
      totalTotalQuantity += issuedTotal;

      return {
        ...item,
        staffRequestItemId: item.staffRequestItemId || matchedReqItem?._id || null,
        itemCode: stock?.code || item.itemCode,
        itemName: stock?.name || item.itemName,
        unit: stock?.unit || item.unit,
        baseUnit: stock?.baseUnit || item.baseUnit,
        multiplierNumerator: multNum,
        multiplierDenominator: multDen,
        multiplier,
        requestedQuantity: item.requestedQuantity ?? matchedReqItem?.requestedQuantity ?? 0,
        requestedTotalQuantity: item.requestedTotalQuantity ?? matchedReqItem?.requestedTotalQuantity ?? 0,
        approvedQuantity: item.approvedQuantity ?? matchedReqItem?.approvedQuantity ?? 0,
        approvedTotalQuantity: item.approvedTotalQuantity ?? matchedReqItem?.approvedTotalQuantity ?? 0,
        issuedQuantity: issuedQty,
        issuedTotalQuantity: issuedTotal
      };
    });

    const siv = new StoreIssueVoucher({
      sivCode,
      staffRequestId: staffRequest?._id || null,
      warehouseId: targetWarehouseId,
      issuedBy: req.user._id,
      receivedBy: receivedBy || recipientEmployee?.user || staffRequest?.requestedBy || null,
      receivedByEmployeeId: recipientEmployee?._id || null,
      issuedToName: issuedToName || empFullName || '',
      department: department || recipientEmployee?.department || '',
      purpose: purpose || staffRequest?.purpose || '',
      issueDate: new Date(),
      items: formattedItems,
      totalItems: formattedItems.length,
      totalQuantity,
      totalTotalQuantity,
      status: 'issued',
      notes
    });

    // Execute atomic stock deduction and ledger logging
    const result = await withTransaction(async (session) => {
      const opts = session ? { session } : {};
      await siv.save(opts);
      const processed = await processSIVIssuance({
        siv,
        issuedBy: req.user._id,
        session
      });
      siv.totalCost = Number(
        siv.items.reduce((sum, it) => sum + (Number(it.totalCost) || 0), 0).toFixed(2)
      );
      await siv.save(opts);
      return processed;
    });

    // Universal Evidence Table Integration (Signed collection slip photo)
    if (attachments.length > 0 || req.files?.length > 0) {
      const filesToAttach = req.files?.length > 0 ? req.files : attachments;
      await attachFilesToEvidence({
        entityType: 'StoreIssueVoucher',
        entityId: siv._id,
        files: filesToAttach,
        user: req.user,
        title: `SIV ${siv.sivCode} Signed Receipt Document`
      });
    }

    res.status(201).json({
      success: true,
      message: 'Items issued and inventory deducted successfully',
      data: result.siv
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// 3. Staff Return & Returns to Suppliers
// ==========================================

export const getStaffReturns = async (req, res) => {
  try {
    const query = {};
    const privilegedRoles = [ROLES.STOREKEEPER, ...MANAGEMENT_ROLES];
    const isPrivileged = req.user?.roles?.some((r) => privilegedRoles.includes(r));

    if (!isPrivileged) {
      const myEmployee = await Employee.findOne({ user: req.user._id }).select('_id').lean();
      const ownershipClauses = [{ returnedBy: req.user._id }];
      if (myEmployee?._id) ownershipClauses.push({ returnedByEmployeeId: myEmployee._id });
      query.$or = ownershipClauses;
    }

    const returns = await StaffReturn.find(query)
      .populate('sivId', 'sivCode')
      .populate('staffRequestId', 'requestCode')
      .populate('returnedBy', 'email')
      .populate('returnedByEmployeeId', 'name employeeNumber jobTitle')
      .populate('receivedBy', 'email')
      .populate('warehouseId', 'name code')
      .populate('items.stockItemId', 'name code unit')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: returns.length, data: returns });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createStaffReturn = async (req, res) => {
  try {
    const {
      warehouseId,
      sivId,
      staffRequestId,
      returnedBy,
      returnedByEmployeeId,
      returnedByName = '',
      reason = '',
      notes = '',
      items = []
    } = req.body;

    const privilegedRoles = [ROLES.STOREKEEPER, ...MANAGEMENT_ROLES];
    const isPrivileged = req.user?.roles?.some((r) => privilegedRoles.includes(r));
    const myEmployee = !isPrivileged
      ? await Employee.findOne({ user: req.user._id }).lean()
      : null;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one item is required for staff return'
      });
    }

    if (!isPrivileged && !sivId) {
      return res.status(400).json({
        success: false,
        message: 'Please select an issued SIV from your previous Staff Request to return or report wastage'
      });
    }

    let sivDoc = null;
    if (sivId) {
      sivDoc = await StoreIssueVoucher.findById(sivId).lean();
      if (!sivDoc) {
        return res.status(404).json({ success: false, message: 'Referenced SIV not found' });
      }
      if (!isPrivileged) {
        const linkedReq = sivDoc.staffRequestId
          ? await StaffRequest.findById(sivDoc.staffRequestId).select('requestedBy').lean()
          : null;
        const ownsSiv =
          String(sivDoc.receivedBy || '') === String(req.user._id) ||
          (myEmployee?._id && String(sivDoc.receivedByEmployeeId || '') === String(myEmployee._id)) ||
          String(linkedReq?.requestedBy || '') === String(req.user._id);
        if (!ownsSiv) {
          return res.status(403).json({
            success: false,
            message: 'You can only return or report wastage for items issued to you'
          });
        }
      }
    }

    const targetWarehouseId = warehouseId || sivDoc?.warehouseId;
    if (!targetWarehouseId) {
      return res.status(400).json({ success: false, message: 'Receiving warehouse is required' });
    }

    let returnerEmployee = myEmployee;
    if (isPrivileged && returnedByEmployeeId) {
      returnerEmployee = await Employee.findById(returnedByEmployeeId).lean();
      if (!returnerEmployee) {
        return res.status(404).json({ success: false, message: 'Returning employee not found' });
      }
    }

    const empFullName = returnerEmployee
      ? [returnerEmployee.name?.first, returnerEmployee.name?.middle, returnerEmployee.name?.last]
          .filter(Boolean)
          .join(' ')
      : '';

    const stockIds = items.map((it) => it.stockItemId).filter(Boolean);
    const stockDocs = await StockItem.find({ _id: { $in: stockIds } }).lean();
    const stockMap = new Map(stockDocs.map((s) => [String(s._id), s]));

    const sivItemsById = new Map((sivDoc?.items || []).map((si) => [String(si._id), si]));
    const sivItemsByStockId = new Map((sivDoc?.items || []).map((si) => [String(si.stockItemId), si]));

    // Track already-returned quantities (pending or accepted) for this SIV so users cannot over-return
    const alreadyReturnedByKey = new Map();
    if (sivDoc) {
      const existingReturns = await StaffReturn.find({
        sivId: sivDoc._id,
        status: { $in: ['pending_review', 'accepted', 'partially_accepted'] }
      })
        .select('items')
        .lean();

      for (const ret of existingReturns) {
        for (const ri of ret.items || []) {
          const key = ri.sivItemId ? `id:${ri.sivItemId}` : `stk:${ri.stockItemId}`;
          const prev = alreadyReturnedByKey.get(key) || 0;
          const baseAmt =
            Number(ri.returnedTotalQuantity) > 0
              ? Number(ri.returnedTotalQuantity)
              : Number(ri.returnedQuantity || 0) * (Number(ri.multiplier) || 1);
          alreadyReturnedByKey.set(key, Number((prev + baseAmt).toFixed(4)));
        }
      }
    }

    let totalQuantity = 0;
    let totalTotalQuantity = 0;
    const formattedItems = [];
    const requestedForKey = new Map();

    for (const item of items) {
      const stock = stockMap.get(String(item.stockItemId));
      const matchedSivItem =
        (item.sivItemId && sivItemsById.get(String(item.sivItemId))) ||
        (item.stockItemId && sivItemsByStockId.get(String(item.stockItemId))) ||
        null;

      // Enforce: when an SIV is linked (mandatory for employees), only items received on that SIV can be returned
      if (sivDoc && !matchedSivItem) {
        return res.status(400).json({
          success: false,
          message: `Item "${stock?.name || item.itemName || item.stockItemId}" was not received through SIV ${sivDoc.sivCode}`
        });
      }

      const multNum =
        matchedSivItem?.multiplierNumerator ??
        stock?.multiplierNumerator ??
        Number(item.multiplierNumerator) ??
        1;
      const multDen =
        matchedSivItem?.multiplierDenominator ??
        stock?.multiplierDenominator ??
        Number(item.multiplierDenominator) ??
        1;
      const multiplier =
        matchedSivItem?.multiplier ||
        stock?.multiplier ||
        (multDen !== 0 ? Number((multNum / multDen).toFixed(6)) : Number(item.multiplier) || 1);

      const unitMode = item.returnUnitType === 'base' ? 'base' : 'package';
      const rawQty = Number(item.inputQuantity ?? item.returnedQuantity ?? item.quantity ?? item.acceptedQuantity) || 0;

      if (rawQty <= 0) {
        return res.status(400).json({
          success: false,
          message: 'Return quantity must be greater than 0'
        });
      }

      let returnedQty = 0;
      let returnedTotal = 0;

      if (unitMode === 'base') {
        const baseInput = Number(item.returnedTotalQuantity ?? rawQty) || rawQty;
        returnedTotal = Number(baseInput.toFixed(4));
        returnedQty = multiplier > 0 ? Number((returnedTotal / multiplier).toFixed(4)) : returnedTotal;
      } else {
        returnedQty = Number(rawQty.toFixed(4));
        returnedTotal = Number((returnedQty * multiplier).toFixed(4));
      }

      // Enforce: cannot return more than received (issued) quantity minus previously returned quantities
      if (sivDoc && matchedSivItem) {
        const key = matchedSivItem._id ? `id:${matchedSivItem._id}` : `stk:${matchedSivItem.stockItemId}`;
        const issuedTotal =
          Number(matchedSivItem.issuedTotalQuantity) > 0
            ? Number(matchedSivItem.issuedTotalQuantity)
            : Number(matchedSivItem.issuedQuantity ?? matchedSivItem.quantity ?? 0) * multiplier;
        const alreadyReturned = alreadyReturnedByKey.get(key) || 0;
        const alreadyInThisReq = requestedForKey.get(key) || 0;
        const remainingTotal = Math.max(0, Number((issuedTotal - alreadyReturned - alreadyInThisReq).toFixed(4)));

        if (returnedTotal > remainingTotal + 0.0001) {
          const baseUnitLabel = matchedSivItem.baseUnit || stock?.baseUnit || stock?.unit || 'unit';
          const pkgUnitLabel = matchedSivItem.unit || stock?.unit || 'unit';
          const remainingPkg = multiplier > 0 ? Number((remainingTotal / multiplier).toFixed(4)) : remainingTotal;
          return res.status(400).json({
            success: false,
            message: `Cannot return more than received for "${stock?.name || matchedSivItem.itemName || 'item'}". Remaining returnable: ${remainingPkg} ${pkgUnitLabel} (${remainingTotal} ${baseUnitLabel}).`
          });
        }
        requestedForKey.set(key, Number((alreadyInThisReq + returnedTotal).toFixed(4)));
      }

      totalQuantity += returnedQty;
      totalTotalQuantity += returnedTotal;

      formattedItems.push({
        ...item,
        sivItemId: item.sivItemId || matchedSivItem?._id || null,
        returnedQuantity: returnedQty,
        returnedTotalQuantity: returnedTotal,
        acceptedQuantity: returnedQty,
        acceptedTotalQuantity: returnedTotal,
        unit: item.unit || matchedSivItem?.unit || stock?.unit,
        baseUnit: item.baseUnit || matchedSivItem?.baseUnit || stock?.baseUnit,
        multiplierNumerator: multNum,
        multiplierDenominator: multDen,
        multiplier,
        condition: item.condition || 'good',
        reason: item.reason || reason
      });
    }

    const returnCode = await generateCode('RET', StaffReturn, 'returnCode');
    const staffReturn = new StaffReturn({
      returnCode,
      warehouseId: targetWarehouseId,
      sivId: sivDoc?._id || null,
      staffRequestId: staffRequestId || sivDoc?.staffRequestId || null,
      returnedBy: isPrivileged
        ? returnedBy || returnerEmployee?.user || sivDoc?.receivedBy || req.user._id
        : req.user._id,
      returnedByEmployeeId: returnerEmployee?._id || null,
      returnedByName: (isPrivileged ? returnedByName : '') || empFullName || req.user?.email || '',
      receivedBy: req.user._id,
      reason,
      notes,
      items: formattedItems,
      totalQuantity,
      totalTotalQuantity,
      status: 'pending_review'
    });

    await staffReturn.save();

    if (req.body.attachments?.length > 0 || req.files?.length > 0) {
      await attachFilesToEvidence({
        entityType: 'StaffReturn',
        entityId: staffReturn._id,
        files: req.files?.length > 0 ? req.files : req.body.attachments,
        user: req.user,
        title: `Staff Return ${staffReturn.returnCode} Proof`
      });
    }

    res.status(201).json({
      success: true,
      message: 'Staff return submitted for manager approval',
      data: staffReturn
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const approveStaffReturn = async (req, res) => {
  try {
    const staffReturn = await StaffReturn.findById(req.params.id);
    if (!staffReturn) {
      return res.status(404).json({ success: false, message: 'Staff return not found' });
    }
    if (staffReturn.status === 'accepted') {
      return res.status(400).json({ success: false, message: 'Staff return is already accepted' });
    }
    if (staffReturn.status === 'rejected') {
      return res.status(400).json({ success: false, message: 'Cannot approve a rejected staff return' });
    }

    await withTransaction(async (session) => {
      const opts = session ? { session } : {};
      for (const item of staffReturn.items) {
        const acceptedQty = Number(item.acceptedQuantity ?? item.returnedQuantity) || 0;
        if (acceptedQty <= 0) continue;

        const multiplier = Number(item.multiplier) || 1;
        const acceptedTotal = Number((acceptedQty * multiplier).toFixed(4));

        let balance = await StockBalance.findOne({
          stockItemId: item.stockItemId,
          warehouseId: staffReturn.warehouseId
        }).session(session);

        if (!balance) {
          balance = new StockBalance({
            stockItemId: item.stockItemId,
            warehouseId: staffReturn.warehouseId,
            balanceQuantity: 0,
            balanceTotalQuantity: 0,
            reservedQuantity: 0,
            reservedTotalQuantity: 0,
            availableQuantity: 0,
            availableTotalQuantity: 0
          });
        }

        balance.balanceQuantity = Number((balance.balanceQuantity + acceptedQty).toFixed(4));
        balance.balanceTotalQuantity = Number((balance.balanceTotalQuantity + acceptedTotal).toFixed(4));
        balance.availableQuantity = Number((balance.balanceQuantity - balance.reservedQuantity).toFixed(4));
        balance.availableTotalQuantity = Number(
          (balance.balanceTotalQuantity - balance.reservedTotalQuantity).toFixed(4)
        );
        balance.lastMovementDate = new Date();
        await balance.save(opts);

        const movementCode = await generateCode('MOV', StockMovement, 'movementCode');
        const movement = new StockMovement({
          movementCode,
          stockItemId: item.stockItemId,
          warehouseId: staffReturn.warehouseId,
          movementType: 'staff_return',
          referenceType: 'StaffReturn',
          referenceId: staffReturn._id,
          quantityIn: acceptedQty,
          totalQuantityIn: acceptedTotal,
          balanceQuantityAfter: balance.balanceQuantity,
          balanceTotalQuantityAfter: balance.balanceTotalQuantity,
          unit: item.unit || 'pcs',
          baseUnit: item.baseUnit || 'pcs',
          multiplierNumerator: item.multiplierNumerator || 1,
          multiplierDenominator: item.multiplierDenominator || 1,
          multiplier,
          performedBy: req.user._id,
          movementDate: new Date(),
          notes: `Staff Return: ${item.reason || staffReturn.returnCode}`
        });
        await movement.save(opts);
      }

      staffReturn.status = 'accepted';
      staffReturn.approvedBy = req.user._id;
      staffReturn.approvedAt = new Date();
      await staffReturn.save(opts);
    });

    res.json({
      success: true,
      message: 'Staff return approved and stock credited back',
      data: staffReturn
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const rejectStaffReturn = async (req, res) => {
  try {
    const { rejectionReason, comments, notes } = req.body || {};
    const staffReturn = await StaffReturn.findById(req.params.id);
    if (!staffReturn) {
      return res.status(404).json({ success: false, message: 'Staff return not found' });
    }
    if (staffReturn.status === 'accepted') {
      return res.status(400).json({ success: false, message: 'Cannot reject an already accepted staff return' });
    }
    if (staffReturn.status === 'rejected') {
      return res.status(400).json({ success: false, message: 'Staff return is already rejected' });
    }

    staffReturn.status = 'rejected';
    staffReturn.rejectionReason = rejectionReason || comments || notes || 'Rejected by Management';
    staffReturn.rejectedBy = req.user._id;
    staffReturn.rejectedAt = new Date();
    await staffReturn.save();

    res.json({ success: true, message: 'Staff return rejected', data: staffReturn });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// 4. Returns to Supplier (GRV Return)
// ==========================================

export const getGRVReturns = async (req, res) => {
  try {
    const returns = await GRVReturn.find()
      .populate('originalGrvId', 'grvCode storeGrvNumber')
      .populate('supplierId', 'name code')
      .populate('warehouseId', 'name code')
      .populate('returnedBy', 'email')
      .populate('items.stockItemId', 'name code unit')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: returns.length, data: returns });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createGRVReturn = async (req, res) => {
  try {
    const returnCode = await generateCode('VRET', GRVReturn, 'returnCode');
    const grvReturn = new GRVReturn({
      ...req.body,
      returnCode,
      returnedBy: req.user._id,
      status: 'approved'
    });

    await withTransaction(async (session) => {
      const opts = session ? { session } : {};
      for (const item of grvReturn.items) {
        const retQty = Number(item.quantity) || 0;
        const multiplier = Number(item.multiplier) || 1;
        const retTotal = retQty * multiplier;

        const balance = await StockBalance.findOne({
          stockItemId: item.stockItemId,
          warehouseId: grvReturn.warehouseId
        }).session(session);

        if (balance) {
          balance.balanceQuantity = Math.max(0, balance.balanceQuantity - retQty);
          balance.balanceTotalQuantity = Math.max(0, balance.balanceTotalQuantity - retTotal);
          balance.availableQuantity = Math.max(0, balance.balanceQuantity - balance.reservedQuantity);
          await balance.save(opts);

          const movementCode = await generateCode('MOV', StockMovement, 'movementCode');
          const movement = new StockMovement({
            movementCode,
            stockItemId: item.stockItemId,
            warehouseId: grvReturn.warehouseId,
            movementType: 'supplier_return',
            referenceType: 'GRVReturn',
            referenceId: grvReturn._id,
            quantityOut: retQty,
            totalQuantityOut: retTotal,
            balanceQuantityAfter: balance.balanceQuantity,
            balanceTotalQuantityAfter: balance.balanceTotalQuantity,
            unit: item.unit || 'pcs',
            baseUnit: item.baseUnit || 'pcs',
            performedBy: req.user._id,
            movementDate: new Date(),
            notes: `Supplier Return: ${grvReturn.returnCode} - ${item.reason || ''}`
          });
          await movement.save(opts);
        }
      }

      await grvReturn.save(opts);
    });

    if (req.body.attachments?.length > 0 || req.files?.length > 0) {
      await attachFilesToEvidence({
        entityType: 'GRVReturn',
        entityId: grvReturn._id,
        files: req.files?.length > 0 ? req.files : req.body.attachments,
        user: req.user,
        title: `Supplier Return ${grvReturn.returnCode} Waybill/Debit Note`
      });
    }

    res.status(201).json({
      success: true,
      message: 'Goods returned to supplier and stock deducted successfully',
      data: grvReturn
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// ==========================================
// 5. Store Scrap & Waste Write-Off
// ==========================================

export const getSIVWastes = async (req, res) => {
  try {
    const wastes = await SIVWaste.find()
      .populate('warehouseId', 'name code')
      .populate('reportedBy', 'email')
      .populate('items.stockItemId', 'name code unit')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: wastes.length, data: wastes });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createSIVWaste = async (req, res) => {
  try {
    const {
      warehouseId,
      reason,
      remarks = '',
      disposalMethod = '',
      items = []
    } = req.body;

    if (!warehouseId) {
      return res.status(400).json({ success: false, message: 'Warehouse is required' });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'At least one item is required for waste write-off' });
    }

    const resolvedReason = reason || remarks || disposalMethod || 'Scrap / waste write-off';
    const stockIds = items.map((it) => it.stockItemId).filter(Boolean);
    const stockDocs = await StockItem.find({ _id: { $in: stockIds } }).lean();
    const stockMap = new Map(stockDocs.map((s) => [String(s._id), s]));

    let totalQuantity = 0;
    let totalTotalQuantity = 0;
    let totalCost = 0;

    const formattedItems = items.map((item) => {
      const stock = stockMap.get(String(item.stockItemId));
      const multiplier = stock?.multiplier || Number(item.multiplier) || 1;
      const qty = Number(item.quantity) || 0;
      const totalQty = Number((qty * multiplier).toFixed(4));
      const unitCost = Number(item.unitCost ?? stock?.averageUnitCost ?? 0);
      const itemTotalCost = Number((totalQty * unitCost).toFixed(2));
      const validCondition = ['damaged', 'expired', 'defective'].includes(item.condition)
        ? item.condition
        : undefined;

      totalQuantity += qty;
      totalTotalQuantity += totalQty;
      totalCost += itemTotalCost;

      return {
        ...item,
        quantity: qty,
        totalQuantity: totalQty,
        unit: item.unit || stock?.unit,
        baseUnit: item.baseUnit || stock?.baseUnit,
        multiplier,
        unitCost,
        totalCost: itemTotalCost,
        condition: validCondition,
        reason: item.reason || item.wasteReason || resolvedReason
      };
    });

    const wasteCode = await generateCode('WST', SIVWaste, 'wasteCode');
    const waste = new SIVWaste({
      warehouseId,
      reason: resolvedReason,
      items: formattedItems,
      totalQuantity,
      totalTotalQuantity,
      totalCost: Number(totalCost.toFixed(2)),
      wasteCode,
      reportedBy: req.user._id,
      status: 'pending_approval'
    });

    await waste.save();

    if (req.body.attachments?.length > 0 || req.files?.length > 0) {
      await attachFilesToEvidence({
        entityType: 'SIVWaste',
        entityId: waste._id,
        files: req.files?.length > 0 ? req.files : req.body.attachments,
        user: req.user,
        title: `Waste Write-Off ${waste.wasteCode} Damage Photos`,
        description: waste.reason
      });
    }

    res.status(201).json({
      success: true,
      message: 'Waste write-off submitted for manager approval',
      data: waste
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const approveSIVWaste = async (req, res) => {
  try {
    const waste = await SIVWaste.findById(req.params.id);
    if (!waste) {
      return res.status(404).json({ success: false, message: 'Waste record not found' });
    }
    if (waste.status === 'approved' || waste.status === 'written_off') {
      return res.status(400).json({ success: false, message: 'Waste record is already approved' });
    }
    if (waste.status === 'rejected') {
      return res.status(400).json({ success: false, message: 'Cannot approve a rejected waste record' });
    }

    await withTransaction(async (session) => {
      const opts = session ? { session } : {};
      for (const item of waste.items) {
        const wasteQty = Number(item.quantity) || 0;
        const multiplier = Number(item.multiplier) || 1;
        const wasteTotal = Number((wasteQty * multiplier).toFixed(4));

        const balance = await StockBalance.findOne({
          stockItemId: item.stockItemId,
          warehouseId: waste.warehouseId
        }).session(session);

        if (balance) {
          balance.balanceQuantity = Math.max(0, Number((balance.balanceQuantity - wasteQty).toFixed(4)));
          balance.balanceTotalQuantity = Math.max(
            0,
            Number((balance.balanceTotalQuantity - wasteTotal).toFixed(4))
          );
          balance.availableQuantity = Math.max(
            0,
            Number((balance.balanceQuantity - balance.reservedQuantity).toFixed(4))
          );
          balance.availableTotalQuantity = Math.max(
            0,
            Number((balance.balanceTotalQuantity - balance.reservedTotalQuantity).toFixed(4))
          );
          balance.lastMovementDate = new Date();
          await balance.save(opts);

          const movementCode = await generateCode('MOV', StockMovement, 'movementCode');
          const movement = new StockMovement({
            movementCode,
            stockItemId: item.stockItemId,
            warehouseId: waste.warehouseId,
            movementType: 'waste',
            referenceType: 'SIVWaste',
            referenceId: waste._id,
            quantityOut: wasteQty,
            totalQuantityOut: wasteTotal,
            balanceQuantityAfter: balance.balanceQuantity,
            balanceTotalQuantityAfter: balance.balanceTotalQuantity,
            unit: item.unit || 'pcs',
            baseUnit: item.baseUnit || 'pcs',
            multiplier,
            unitCost: item.unitCost || 0,
            totalCost: item.totalCost || 0,
            performedBy: req.user._id,
            movementDate: new Date(),
            notes: `Waste write-off: ${waste.reason}`
          });
          await movement.save(opts);
        }
      }

      waste.status = 'approved';
      waste.approvedBy = req.user._id;
      waste.approvedAt = new Date();
      await waste.save(opts);
    });

    res.json({
      success: true,
      message: 'Waste write-off approved and inventory deducted',
      data: waste
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const rejectSIVWaste = async (req, res) => {
  try {
    const { rejectionReason, comments, notes } = req.body || {};
    const waste = await SIVWaste.findById(req.params.id);
    if (!waste) {
      return res.status(404).json({ success: false, message: 'Waste record not found' });
    }
    if (waste.status === 'approved' || waste.status === 'written_off') {
      return res.status(400).json({ success: false, message: 'Cannot reject an already approved waste record' });
    }
    if (waste.status === 'rejected') {
      return res.status(400).json({ success: false, message: 'Waste record is already rejected' });
    }

    waste.status = 'rejected';
    waste.rejectionReason = rejectionReason || comments || notes || 'Rejected by Management';
    waste.rejectedBy = req.user._id;
    waste.rejectedAt = new Date();
    await waste.save();

    res.json({ success: true, message: 'Waste write-off rejected', data: waste });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// 5. CAO / Management Delete Handlers
// ==========================================

const deleteStoreRequestRecord = async (Model, req, res, label) => {
  try {
    const doc = await Model.findByIdAndDelete(req.params.id);
    if (!doc) {
      return res.status(404).json({ success: false, message: `${label} not found` });
    }
    res.json({ success: true, message: `${label} deleted` });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteStaffRequest = (req, res) =>
  deleteStoreRequestRecord(StaffRequest, req, res, 'Staff request');

export const deleteStoreIssueVoucher = (req, res) =>
  deleteStoreRequestRecord(StoreIssueVoucher, req, res, 'Store issue voucher');

export const deleteStaffReturn = (req, res) =>
  deleteStoreRequestRecord(StaffReturn, req, res, 'Staff return');

export const deleteGRVReturn = (req, res) =>
  deleteStoreRequestRecord(GRVReturn, req, res, 'Supplier return');

export const deleteSIVWaste = (req, res) =>
  deleteStoreRequestRecord(SIVWaste, req, res, 'Waste record');
