import GoodsReceivedVoucher from '../models/GoodsReceivedVoucher.js';
import CreditTransaction from '../models/CreditTransaction.js';
import CreditPayment from '../models/CreditPayment.js';
import PurchaseOrder from '../models/PurchaseOrder.js';
import StockItem from '../models/StockItem.js';
import {
  generateCode,
  generateNextStockCode,
  calculateQuantityRelationship,
  processGRVAcceptance,
  withTransaction
} from '../utils/inventoryService.js';
import { attachFilesToEvidence, getEvidenceForEntity } from '../utils/evidenceHelper.js';

/**
 * Get all Goods Received Vouchers with filtering
 */
export const ensureCreditTransactionForGRV = async (grv, userId) => {
  if (!grv.supplierId || !(grv.totalAmount > 0)) return;
  const existingTx = await CreditTransaction.findOne({ grvId: grv._id });
  if (existingTx) return;

  const total = Number(Number(grv.totalAmount).toFixed(2));
  const rawPaid =
    grv.paymentStatus === 'paid'
      ? total
      : grv.paymentStatus === 'partially_paid'
      ? Number(grv.paidAmount || 0)
      : 0;
  const debitAmount = Math.min(Math.max(0, Number(rawPaid.toFixed(2))), total);
  const balance = Math.max(0, Number((total - debitAmount).toFixed(2)));
  const txPaymentStatus = balance <= 0 ? 'paid' : debitAmount > 0 ? 'partially_paid' : 'unpaid';

  const transactionCode = await generateCode('CTX', CreditTransaction, 'transactionCode');
  const tx = await CreditTransaction.create({
    transactionCode,
    supplierId: grv.supplierId,
    purchaseOrderId: grv.purchaseOrderId || undefined,
    grvId: grv._id,
    transactionType: 'invoice_credit',
    transactionDate: new Date(),
    description: `GRV ${grv.grvCode} (${grv.storeGrvNumber || 'Accepted'})`,
    creditAmount: total,
    debitAmount,
    balance,
    paymentStatus: txPaymentStatus,
    createdBy: userId
  });

  if (debitAmount > 0) {
    const paymentCode = await generateCode('PAY', CreditPayment, 'paymentCode');
    await CreditPayment.create({
      paymentCode,
      creditTransactionId: tx._id,
      supplierId: grv.supplierId,
      paymentDate: grv.purchaserGeneratedDate || new Date(),
      amount: debitAmount,
      paymentMethod: grv.paymentMethod || 'bank_transfer',
      referenceNumber: grv.paymentReference || grv.supplierInvoiceNumber || '',
      recordedBy: grv.purchaserId || userId,
      status: 'completed',
      notes:
        txPaymentStatus === 'paid'
          ? `Full upfront payment on GRV ${grv.grvCode}`
          : `Partial upfront payment on GRV ${grv.grvCode} (Remaining: ETB ${balance.toLocaleString()})`
    });
  }
};

export const getGRVs = async (req, res) => {
  try {
    const { status, warehouseId, supplierId, purchaserId, page = 1, limit = 50 } = req.query;
    const query = {};

    if (status) query.status = status;
    if (warehouseId) query.warehouseId = warehouseId;
    if (supplierId) query.supplierId = supplierId;
    if (purchaserId) query.purchaserId = purchaserId;

    const total = await GoodsReceivedVoucher.countDocuments(query);
    const grvs = await GoodsReceivedVoucher.find(query)
      .populate('supplierId', 'name code phone')
      .populate('warehouseId', 'name code')
      .populate('purchaserId', 'email')
      .populate('storeKeeperId', 'email')
      .populate('purchaseOrderId', 'purchaseOrderCode')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    res.json({
      success: true,
      count: grvs.length,
      total,
      page: Number(page),
      pages: Math.ceil(total / limit),
      data: grvs
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Get single GRV by ID (including Universal Evidence attachments)
 */
export const getGRVById = async (req, res) => {
  try {
    const grv = await GoodsReceivedVoucher.findById(req.params.id)
      .populate('supplierId')
      .populate('warehouseId')
      .populate('purchaserId', 'email')
      .populate('storeKeeperId', 'email')
      .populate('purchaseOrderId')
      .populate('items.stockItemId')
      .populate('items.targetLocationId');

    if (!grv) {
      return res.status(404).json({ success: false, message: 'GRV not found' });
    }

    // Universal Evidence polymorphic attachment integration
    const evidence = await getEvidenceForEntity('GoodsReceivedVoucher', grv._id);

    res.json({
      success: true,
      data: {
        ...grv.toObject(),
        evidence: evidence?.attachments || []
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Step 1: Purchaser generates GRV upon delivery
 * Initial status: 'pending_store_acceptance'
 * Inventory remains unaffected at this step!
 */
export const createGRVByPurchaser = async (req, res) => {
  try {
    const {
      purchaseOrderId,
      supplierId,
      warehouseId,
      supplierInvoiceNumber,
      deliveryNoteNumber,
      purchaserGeneratedDate,
      stockType = 'inventory',
      includeVat = true,
      deliveredByName = '',
      receivedByName = '',
      deliveryStatus = 'fully_delivered',
      deliveryStatusRemarks = '',
      paymentStatus = 'unpaid',
      paidAmount = 0,
      paymentMethod = 'bank_transfer',
      paymentReference = '',
      items = [],
      notes = '',
      attachments = []
    } = req.body;

    if (!supplierId || !warehouseId || !supplierInvoiceNumber) {
      return res.status(400).json({
        success: false,
        message: 'supplierId, warehouseId, and supplierInvoiceNumber are required'
      });
    }

    if (!items || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one item is required in GRV'
      });
    }

    const grvCode = await generateCode('GRV', GoodsReceivedVoucher, 'grvCode');

    let totalReceivedQuantity = 0;
    let subtotalAmount = 0;
    let totalVatAmount = 0;
    let totalAmount = 0;
    const vatMultiplier = includeVat ? 0.15 : 0;
    const usedNewCodes = new Set();

    const formattedItems = [];
    for (const item of items) {
      const receivedQty = Number(item.receivedQuantity) || 0;
      const multNum = Number(item.multiplierNumerator) || 1;
      const multDen = Number(item.multiplierDenominator) || 1;
      const { multiplier } = calculateQuantityRelationship({
        quantity: 1,
        multiplierNumerator: multNum,
        multiplierDenominator: multDen
      });
      const finalMultiplier = Number(item.multiplier) || multiplier || 1;
      const receivedTotalQty = Number((receivedQty * finalMultiplier).toFixed(4));

      const isReverse = Boolean(item.reverseCalculateFromTotal);
      let unitCost = Number(item.unitCost) || 0;
      let lineSubtotal = 0;
      let lineVat = 0;
      let totalCost = 0;

      if (isReverse && item.totalPriceInput !== undefined && item.totalPriceInput !== '') {
        totalCost = Number(item.totalPriceInput) || 0;
        lineSubtotal = includeVat ? totalCost / 1.15 : totalCost;
        lineVat = totalCost - lineSubtotal;
        unitCost = receivedQty > 0 ? Number((lineSubtotal / receivedQty).toFixed(4)) : 0;
      } else {
        lineSubtotal = receivedQty * unitCost;
        lineVat = lineSubtotal * vatMultiplier;
        totalCost = Number((lineSubtotal + lineVat).toFixed(2));
      }

      totalReceivedQuantity += receivedQty;
      subtotalAmount += lineSubtotal;
      totalVatAmount += lineVat;
      totalAmount += totalCost;

      const isNew = Boolean(item.isNewItem || !item.stockItemId);
      let resolvedItemCode = item.itemCode ? String(item.itemCode).trim() : '';
      if (isNew) {
        const codeExists =
          !resolvedItemCode ||
          usedNewCodes.has(resolvedItemCode) ||
          (await StockItem.exists({ code: resolvedItemCode }));
        if (codeExists) {
          resolvedItemCode = await generateNextStockCode(usedNewCodes);
        }
        usedNewCodes.add(resolvedItemCode);
      }

      formattedItems.push({
        ...item,
        stockItemId: isNew ? undefined : item.stockItemId,
        isNewItem: isNew,
        itemCode: resolvedItemCode || item.itemCode,
        itemType: item.itemType || stockType || 'inventory',
        unit: item.unit || 'pcs',
        baseUnit: item.baseUnit || item.unit || 'pcs',
        multiplierNumerator: multNum,
        multiplierDenominator: multDen,
        multiplier: finalMultiplier,
        reorderLevelQuantity: Number(item.reorderLevelQuantity) || 0,
        minimumStockQuantity: Number(item.minimumStockQuantity) || 0,
        maximumStockQuantity: Number(item.maximumStockQuantity) || 0,
        receivedQuantity: receivedQty,
        receivedTotalQuantity: receivedTotalQty,
        acceptedQuantity: 0,
        acceptedTotalQuantity: 0,
        rejectedQuantity: 0,
        rejectedTotalQuantity: 0,
        unitCost,
        vatAmount: Number(lineVat.toFixed(2)),
        totalCost: Number(totalCost.toFixed(2)),
        reverseCalculateFromTotal: isReverse,
        condition: item.condition || 'good'
      });
    }

    const normalizedPaymentStatus = ['unpaid', 'partially_paid', 'paid'].includes(paymentStatus)
      ? paymentStatus
      : 'unpaid';
    const roundedTotal = Number(totalAmount.toFixed(2));
    let resolvedPaidAmount = 0;
    let resolvedRemainingAmount = roundedTotal;

    if (normalizedPaymentStatus === 'paid') {
      resolvedPaidAmount = roundedTotal;
      resolvedRemainingAmount = 0;
    } else if (normalizedPaymentStatus === 'partially_paid') {
      resolvedPaidAmount = Number(Number(paidAmount || 0).toFixed(2));
      if (resolvedPaidAmount <= 0 || resolvedPaidAmount >= roundedTotal) {
        return res.status(400).json({
          success: false,
          message: 'For partially paid GRV, paidAmount must be greater than 0 and less than totalAmount'
        });
      }
      resolvedRemainingAmount = Number((roundedTotal - resolvedPaidAmount).toFixed(2));
    }

    const grv = new GoodsReceivedVoucher({
      grvCode,
      purchaseOrderId: purchaseOrderId || null,
      supplierId,
      warehouseId,
      purchaserId: req.user._id,
      purchaserGeneratedDate: purchaserGeneratedDate ? new Date(purchaserGeneratedDate) : new Date(),
      supplierInvoiceNumber,
      deliveryNoteNumber,
      stockType,
      includeVat: Boolean(includeVat),
      vatRate: vatMultiplier,
      subtotalAmount: Number(subtotalAmount.toFixed(2)),
      vatAmount: Number(totalVatAmount.toFixed(2)),
      deliveredByName: deliveredByName || req.user?.email || '',
      receivedByName: receivedByName || '',
      status: 'pending_store_acceptance',
      deliveryStatus,
      deliveryStatusRemarks,
      items: formattedItems,
      totalItems: formattedItems.length,
      totalReceivedQuantity,
      totalAcceptedQuantity: 0,
      totalRejectedQuantity: 0,
      totalAmount: roundedTotal,
      paymentStatus: normalizedPaymentStatus,
      paidAmount: resolvedPaidAmount,
      remainingAmount: resolvedRemainingAmount,
      paymentMethod: normalizedPaymentStatus === 'unpaid' ? 'bank_transfer' : paymentMethod || 'bank_transfer',
      paymentReference: normalizedPaymentStatus === 'unpaid' ? '' : paymentReference || '',
      notes
    });

    await grv.save();

    // Immediately sync Credit Bill & upfront Payment History directly from GRV
    await ensureCreditTransactionForGRV(grv, req.user._id);

    // Universal Evidence Table Attachment for Invoice & Delivery Note files
    if (attachments.length > 0 || req.files?.length > 0) {
      const filesToAttach = req.files?.length > 0 ? req.files : attachments;
      await attachFilesToEvidence({
        entityType: 'GoodsReceivedVoucher',
        entityId: grv._id,
        files: filesToAttach,
        user: req.user,
        title: `GRV ${grv.grvCode} Supplier Delivery Proof`,
        description: `Invoice: ${grv.supplierInvoiceNumber}, Delivery Note: ${grv.deliveryNoteNumber || 'N/A'}`
      });
    }

    res.status(201).json({
      success: true,
      message: 'GRV created by Purchaser and is pending Storekeeper acceptance',
      data: grv
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

/**
 * Purchaser updates GRV details before acceptance
 */
export const updateGRVByPurchaser = async (req, res) => {
  try {
    const grv = await GoodsReceivedVoucher.findById(req.params.id);
    if (!grv) {
      return res.status(404).json({ success: false, message: 'GRV not found' });
    }

    if (grv.status !== 'pending_store_acceptance') {
      return res.status(400).json({
        success: false,
        message: 'Only GRVs pending store acceptance can be modified by Purchaser'
      });
    }

    const allowedFields = [
      'supplierInvoiceNumber',
      'deliveryNoteNumber',
      'purchaserGeneratedDate',
      'deliveredByName',
      'receivedByName',
      'deliveryStatus',
      'deliveryStatusRemarks',
      'notes'
    ];
    for (const key of allowedFields) {
      if (req.body[key] !== undefined) {
        grv[key] = req.body[key];
      }
    }
    await grv.save();

    if (req.body.attachments?.length > 0 || req.files?.length > 0) {
      const filesToAttach = req.files?.length > 0 ? req.files : req.body.attachments;
      await attachFilesToEvidence({
        entityType: 'GoodsReceivedVoucher',
        entityId: grv._id,
        files: filesToAttach,
        user: req.user,
        title: `GRV ${grv.grvCode} Updated Documents`
      });
    }

    res.json({ success: true, message: 'GRV updated successfully', data: grv });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

/**
 * Step 2: Storekeeper reviews, inspects, and accepts/rejects GRV
 * - Records storeKeeperComment and deliveryStatus
 * - Generates storeGrvNumber
 * - Atomically executes stock balance upsert, new item registration, and ledger movements
 */
export const acceptGRVByStoreKeeper = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      storeKeeperComment = '',
      deliveryStatus = 'fully_delivered',
      deliveryStatusRemarks = '',
      paymentStatus = 'unpaid',
      paidAmount = 0,
      paymentMethod = 'bank_transfer',
      paymentReference = '',
      items = [],
      attachments = []
    } = req.body;

    const grv = await GoodsReceivedVoucher.findById(id);
    if (!grv) {
      return res.status(404).json({ success: false, message: 'GRV not found' });
    }

    if (grv.status === 'accepted') {
      return res.status(400).json({
        success: false,
        message: 'GRV has already been accepted and stock updated'
      });
    }

    if (grv.status === 'rejected' || grv.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        message: `Cannot accept GRV in ${grv.status} status`
      });
    }

    // Update item-level acceptance/rejection from storekeeper's physical check
    let totalAcceptedQuantity = 0;
    let totalRejectedQuantity = 0;
    let totalAmount = 0;

    if (items && items.length > 0) {
      for (let idx = 0; idx < items.length; idx++) {
        const itemInput = items[idx];
        const targetItem =
          (itemInput._id && grv.items.id(itemInput._id)) ||
          grv.items[itemInput.index ?? idx];
        if (targetItem) {
          const parsedAccepted = Number(itemInput.acceptedQuantity);
          const acceptedQty = Number.isFinite(parsedAccepted)
            ? parsedAccepted
            : targetItem.receivedQuantity;
          const rejectedQty = Number(itemInput.rejectedQuantity) || 0;
          const multiplier = Number(targetItem.multiplier) || 1;

          targetItem.acceptedQuantity = acceptedQty;
          targetItem.acceptedTotalQuantity = Number((acceptedQty * multiplier).toFixed(4));
          targetItem.rejectedQuantity = rejectedQty;
          targetItem.rejectedTotalQuantity = Number((rejectedQty * multiplier).toFixed(4));
          targetItem.condition = itemInput.condition || targetItem.condition || 'good';
          targetItem.storeRemarks = itemInput.storeRemarks || '';
          targetItem.targetLocationId = itemInput.targetLocationId || targetItem.targetLocationId;
          targetItem.binLocation = itemInput.binLocation || targetItem.binLocation;
          targetItem.batchNumber = itemInput.batchNumber || targetItem.batchNumber;
          targetItem.lotNumber = itemInput.lotNumber || targetItem.lotNumber;
          targetItem.expiryDate = itemInput.expiryDate || targetItem.expiryDate;

          totalAcceptedQuantity += acceptedQty;
          totalRejectedQuantity += rejectedQty;
          totalAmount += acceptedQty * targetItem.unitCost;
        }
      }
    } else {
      // Default: accept all received if not itemized
      for (const targetItem of grv.items) {
        const acceptedQty = targetItem.receivedQuantity;
        const multiplier = Number(targetItem.multiplier) || 1;
        targetItem.acceptedQuantity = acceptedQty;
        targetItem.acceptedTotalQuantity = Number((acceptedQty * multiplier).toFixed(4));
        targetItem.rejectedQuantity = 0;
        targetItem.rejectedTotalQuantity = 0;
        totalAcceptedQuantity += acceptedQty;
        totalAmount += acceptedQty * targetItem.unitCost;
      }
    }

    grv.totalAcceptedQuantity = totalAcceptedQuantity;
    grv.totalRejectedQuantity = totalRejectedQuantity;
    grv.totalAmount = totalAmount;

    // Process atomic stock upsert, moving average cost update, and PO/Finance linking
    const result = await withTransaction(async (session) => {
      return await processGRVAcceptance({
        grv,
        storeKeeperId: req.user._id,
        storeKeeperComment,
        deliveryStatus,
        deliveryStatusRemarks,
        session
      });
    });

    // Auto-create Vendor Credit Bill (Payable) in Finance
    await ensureCreditTransactionForGRV(grv, req.user._id);

    // Universal Evidence Table Attachment for Store Inspection photos
    if (attachments.length > 0 || req.files?.length > 0) {
      const filesToAttach = req.files?.length > 0 ? req.files : attachments;
      await attachFilesToEvidence({
        entityType: 'GoodsReceivedVoucher',
        entityId: grv._id,
        files: filesToAttach,
        user: req.user,
        title: `GRV ${grv.grvCode} Storekeeper Inspection Photos`,
        description: storeKeeperComment,
        note: `Store acceptance: ${deliveryStatus}`
      });
    }

    res.json({
      success: true,
      message:
        'GRV accepted by Storekeeper. Stock balances and ledger updated successfully.',
      data: result.grv
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Storekeeper completely rejects the incoming GRV
 */
export const rejectGRVByStoreKeeper = async (req, res) => {
  try {
    const { id } = req.params;
    const { storeKeeperComment = 'Goods rejected by Storekeeper', attachments = [] } = req.body;

    const grv = await GoodsReceivedVoucher.findById(id);
    if (!grv) {
      return res.status(404).json({ success: false, message: 'GRV not found' });
    }

    if (grv.status === 'accepted') {
      return res.status(400).json({
        success: false,
        message: 'Cannot reject an already accepted GRV'
      });
    }

    grv.status = 'rejected';
    grv.storeKeeperId = req.user._id;
    grv.storeAcceptedAt = new Date();
    grv.storeKeeperComment = storeKeeperComment;
    await grv.save();

    // Universal Evidence for Rejection proof (e.g. photos of broken seals, damaged boxes)
    if (attachments.length > 0 || req.files?.length > 0) {
      const filesToAttach = req.files?.length > 0 ? req.files : attachments;
      await attachFilesToEvidence({
        entityType: 'GoodsReceivedVoucher',
        entityId: grv._id,
        files: filesToAttach,
        user: req.user,
        title: `GRV ${grv.grvCode} Rejection Proof`,
        description: storeKeeperComment
      });
    }

    res.json({
      success: true,
      message: 'GRV rejected. No inventory updates performed.',
      data: grv
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteGRV = async (req, res) => {
  try {
    const grv = await GoodsReceivedVoucher.findByIdAndDelete(req.params.id);
    if (!grv) {
      return res.status(404).json({ success: false, message: 'GRV not found' });
    }
    res.json({ success: true, message: 'GRV deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const approvePartiallyAcceptedGRV = async (req, res) => {
  try {
    const grv = await GoodsReceivedVoucher.findById(req.params.id);
    if (!grv) {
      return res.status(404).json({ success: false, message: 'GRV not found' });
    }
    if (grv.status !== 'partially_accepted') {
      return res.status(400).json({
        success: false,
        message: 'Only partially accepted GRVs can be approved here'
      });
    }

    grv.status = 'accepted';
    grv.approvalStatus = 'approved';
    grv.approvedBy = req.user._id;
    grv.approvedAt = new Date();
    await grv.save();

    await ensureCreditTransactionForGRV(grv, req.user._id);

    res.status(200).json({
      success: true,
      message: 'Partially accepted GRV approved',
      data: grv
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
