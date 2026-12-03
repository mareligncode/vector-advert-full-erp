import PurchaserCreditEntry from '../models/PurchaserCreditEntry.js';
import TransportCost from '../models/TransportCost.js';

// ==========================================
// 1. Credit Management Controllers
// ==========================================

export const getCreditEntries = async (req, res) => {
  try {
    const { search, status, transactionType } = req.query;
    const query = {};

    if (status) query.status = status;
    if (transactionType) query.transactionType = transactionType;
    if (search) {
      query.$or = [
        { creditorName: { $regex: search, $options: 'i' } },
        { productName: { $regex: search, $options: 'i' } },
        { creditorContact: { $regex: search, $options: 'i' } },
        { notes: { $regex: search, $options: 'i' } }
      ];
    }

    const entries = await PurchaserCreditEntry.find(query)
      .populate('createdBy', 'email')
      .sort({ date: -1, createdAt: -1 });

    res.json({ success: true, count: entries.length, data: entries });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createCreditEntry = async (req, res) => {
  try {
    const {
      date,
      creditorName,
      creditorContact = '',
      productName,
      quantity,
      unitPrice,
      transactionType = 'credit_given',
      status,
      paidAmount = 0,
      dueDate,
      notes = ''
    } = req.body;

    const qty = Number(quantity);
    const price = Number(unitPrice);
    if (!creditorName || !productName || Number.isNaN(qty) || qty <= 0 || Number.isNaN(price) || price < 0) {
      return res.status(400).json({
        success: false,
        message: 'creditorName, productName, quantity (> 0), and unitPrice (>= 0) are required'
      });
    }

    const totalAmount = Number((qty * price).toFixed(2));
    const resolvedPaid = Math.min(Math.max(0, Number(paidAmount || 0)), totalAmount);
    const resolvedStatus =
      status && ['unpaid', 'partial', 'paid'].includes(status)
        ? status
        : resolvedPaid >= totalAmount && totalAmount > 0
        ? 'paid'
        : resolvedPaid > 0
        ? 'partial'
        : 'unpaid';

    const entry = await PurchaserCreditEntry.create({
      date: date ? new Date(date) : new Date(),
      creditorName,
      creditorContact,
      productName,
      quantity: qty,
      unitPrice: price,
      totalAmount,
      transactionType,
      status: resolvedStatus,
      paidAmount: resolvedStatus === 'paid' ? totalAmount : resolvedPaid,
      dueDate: dueDate ? new Date(dueDate) : undefined,
      notes,
      createdBy: req.user._id
    });

    res.status(201).json({ success: true, data: entry });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const updateCreditEntry = async (req, res) => {
  try {
    const existing = await PurchaserCreditEntry.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Credit entry not found' });
    }

    const qty = req.body.quantity !== undefined ? Number(req.body.quantity) : existing.quantity;
    const price = req.body.unitPrice !== undefined ? Number(req.body.unitPrice) : existing.unitPrice;
    const totalAmount = Number((qty * price).toFixed(2));
    const rawPaid = req.body.paidAmount !== undefined ? Number(req.body.paidAmount) : existing.paidAmount;
    const resolvedPaid = Math.min(Math.max(0, rawPaid), totalAmount);

    let resolvedStatus = req.body.status;
    if (resolvedStatus === 'paid') {
      // keep paidAmount = totalAmount
    } else if (!['unpaid', 'partial', 'paid'].includes(resolvedStatus)) {
      resolvedStatus =
        resolvedPaid >= totalAmount && totalAmount > 0 ? 'paid' : resolvedPaid > 0 ? 'partial' : 'unpaid';
    }

    const updated = await PurchaserCreditEntry.findByIdAndUpdate(
      req.params.id,
      {
        date: req.body.date ? new Date(req.body.date) : existing.date,
        creditorName: req.body.creditorName ?? existing.creditorName,
        creditorContact: req.body.creditorContact ?? existing.creditorContact,
        productName: req.body.productName ?? existing.productName,
        quantity: qty,
        unitPrice: price,
        totalAmount,
        transactionType: req.body.transactionType ?? existing.transactionType,
        status: resolvedStatus,
        paidAmount: resolvedStatus === 'paid' ? totalAmount : resolvedPaid,
        dueDate: req.body.dueDate ? new Date(req.body.dueDate) : req.body.dueDate === '' ? undefined : existing.dueDate,
        notes: req.body.notes ?? existing.notes
      },
      { new: true, runValidators: true }
    );

    res.json({ success: true, data: updated });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const recordCreditEntryPayment = async (req, res) => {
  try {
    const entry = await PurchaserCreditEntry.findById(req.params.id);
    if (!entry) {
      return res.status(404).json({ success: false, message: 'Credit entry not found' });
    }

    const amount = Number(req.body.amount);
    const remaining = Math.max(0, Number((entry.totalAmount - entry.paidAmount).toFixed(2)));
    if (!amount || amount <= 0) {
      return res.status(400).json({ success: false, message: 'Payment amount must be greater than zero' });
    }
    if (amount > remaining + 0.01) {
      return res.status(400).json({
        success: false,
        message: `Payment amount (ETB ${amount}) cannot exceed remaining balance (ETB ${remaining})`
      });
    }

    entry.paidAmount = Math.min(entry.totalAmount, Number((entry.paidAmount + amount).toFixed(2)));
    entry.status = entry.paidAmount >= entry.totalAmount ? 'paid' : 'partial';
    await entry.save();

    res.json({ success: true, data: entry });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const deleteCreditEntry = async (req, res) => {
  try {
    const deleted = await PurchaserCreditEntry.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Credit entry not found' });
    }
    res.json({ success: true, message: 'Credit entry deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// 2. Transport Cost Management Controllers
// ==========================================

export const getTransportCosts = async (req, res) => {
  try {
    const { search } = req.query;
    const query = {};

    if (search) {
      query.$or = [
        { item: { $regex: search, $options: 'i' } },
        { location: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    const costs = await TransportCost.find(query)
      .populate('createdBy', 'email')
      .sort({ date: -1, createdAt: -1 });

    res.json({ success: true, count: costs.length, data: costs });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createTransportCost = async (req, res) => {
  try {
    const { date, item, quantity, location, paymentAmount, description = '' } = req.body;
    const qty = Number(quantity);
    const amount = Number(paymentAmount);

    if (!item || !location || Number.isNaN(qty) || qty <= 0 || Number.isNaN(amount) || amount < 0) {
      return res.status(400).json({
        success: false,
        message: 'item, location, quantity (> 0), and paymentAmount (>= 0) are required'
      });
    }

    const record = await TransportCost.create({
      date: date ? new Date(date) : new Date(),
      item,
      quantity: qty,
      location,
      paymentAmount: amount,
      description,
      createdBy: req.user._id
    });

    res.status(201).json({ success: true, data: record });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const updateTransportCost = async (req, res) => {
  try {
    const updated = await TransportCost.findByIdAndUpdate(
      req.params.id,
      {
        ...(req.body.date !== undefined ? { date: new Date(req.body.date) } : {}),
        ...(req.body.item !== undefined ? { item: req.body.item } : {}),
        ...(req.body.quantity !== undefined ? { quantity: Number(req.body.quantity) } : {}),
        ...(req.body.location !== undefined ? { location: req.body.location } : {}),
        ...(req.body.paymentAmount !== undefined ? { paymentAmount: Number(req.body.paymentAmount) } : {}),
        ...(req.body.description !== undefined ? { description: req.body.description } : {})
      },
      { new: true, runValidators: true }
    );

    if (!updated) {
      return res.status(404).json({ success: false, message: 'Transport cost record not found' });
    }
    res.json({ success: true, data: updated });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const deleteTransportCost = async (req, res) => {
  try {
    const deleted = await TransportCost.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Transport cost record not found' });
    }
    res.json({ success: true, message: 'Transport cost deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
