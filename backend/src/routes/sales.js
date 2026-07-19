const express = require('express');
const { Sale, Product, StockMovement, Customer, nextNumber } = require('../models');

const router = express.Router();

function computeTotals(items, orderDiscount = 0, taxRate = 0.15) {
  let subtotal = 0;
  let lineDiscounts = 0;
  let cogs = 0;
  for (const it of items) {
    subtotal += it.qty * it.unitPrice;
    lineDiscounts += it.discount || 0;
    cogs += it.qty * (it.unitCost || 0);
  }
  const discountTotal = lineDiscounts + (orderDiscount || 0);
  const taxable = Math.max(0, subtotal - discountTotal);
  const tax = +(taxable * taxRate).toFixed(2);
  const total = +(taxable + tax).toFixed(2);
  return { subtotal, discountTotal, tax, total, cogs };
}

// Enrich items from the product catalog (authoritative prices/cost snapshot)
async function buildItems(rawItems) {
  const items = [];
  for (const raw of rawItems || []) {
    const qty = Number(raw.qty);
    if (!qty || qty <= 0) continue;
    const product = raw.product ? await Product.findById(raw.product) : null;
    items.push({
      product: product ? product._id : undefined,
      code: product ? product.code : raw.code || '',
      name: product ? product.name : raw.name || 'Item',
      qty,
      unitPrice: raw.unitPrice != null ? Number(raw.unitPrice) : product ? product.sellPrice : 0,
      unitCost: product ? product.costPrice : Number(raw.unitCost) || 0,
      discount: Number(raw.discount) || 0,
    });
  }
  return items;
}

async function deductStock(sale) {
  for (const it of sale.items) {
    if (!it.product) continue;
    await Product.updateOne({ _id: it.product }, { $inc: { stock: -it.qty } });
    await StockMovement.create({
      product: it.product,
      productName: it.name,
      type: 'sale',
      qty: -it.qty,
      refNumber: sale.number,
    });
  }
}

async function restoreStock(sale) {
  for (const it of sale.items) {
    if (!it.product) continue;
    await Product.updateOne({ _id: it.product }, { $inc: { stock: it.qty } });
    await StockMovement.create({
      product: it.product,
      productName: it.name,
      type: 'void',
      qty: it.qty,
      refNumber: sale.number,
      note: 'Sale voided — stock returned',
    });
  }
}

async function checkStock(items) {
  for (const it of items) {
    if (!it.product) continue;
    const p = await Product.findById(it.product).lean();
    if (p && p.stock < it.qty) {
      return `Not enough stock for ${p.name}: ${p.stock} available, ${it.qty} requested`;
    }
  }
  return null;
}

// List with filters
router.get('/', async (req, res, next) => {
  try {
    const { from, to, status, paid, q, customer, staff } = req.query;
    const filter = {};
    if (status) filter.status = status;
    else filter.status = { $ne: 'void' };
    if (paid === 'true') filter.paid = true;
    if (paid === 'false') filter.paid = false;
    if (customer) filter.customer = customer;
    if (staff) filter.staff = staff;
    if (from || to) {
      filter.date = {};
      if (from) filter.date.$gte = new Date(from);
      if (to) {
        const end = new Date(to);
        end.setHours(23, 59, 59, 999);
        filter.date.$lte = end;
      }
    }
    if (q) {
      const rx = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ number: rx }, { customerName: rx }, { 'items.name': rx }];
    }
    const sales = await Sale.find(filter).sort({ date: -1 }).limit(500).lean();
    res.json(sales);
  } catch (e) {
    next(e);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const sale = await Sale.findById(req.params.id).lean();
    if (!sale) return res.status(404).json({ error: 'Sale not found' });
    res.json(sale);
  } catch (e) {
    next(e);
  }
});

// Create sale or draft. Supports offlineId dedupe for offline sync.
router.post('/', async (req, res, next) => {
  try {
    const body = req.body || {};
    if (body.offlineId) {
      const existing = await Sale.findOne({ offlineId: body.offlineId });
      if (existing) return res.json(existing); // already synced
    }
    const items = await buildItems(body.items);
    if (!items.length) return res.status(400).json({ error: 'Sale needs at least one item' });
    const status = body.status === 'draft' ? 'draft' : 'completed';

    if (status === 'completed') {
      const stockErr = await checkStock(items);
      if (stockErr && !body.allowNegativeStock) return res.status(400).json({ error: stockErr });
    }

    const taxRate = body.taxRate != null ? Number(body.taxRate) : 0.15;
    const totals = computeTotals(items, Number(body.orderDiscount) || 0, taxRate);
    const payments = (body.payments || []).filter((p) => p.amount > 0);
    const paidAmount = payments.reduce((s, p) => s + p.amount, 0);

    let customerName = body.customerName || 'Walk-in';
    if (body.customer) {
      const c = await Customer.findById(body.customer).lean();
      if (c) customerName = c.name;
    }

    const sale = await Sale.create({
      number: await nextNumber('sale', 'SAL'),
      date: body.date ? new Date(body.date) : new Date(),
      customer: body.customer || undefined,
      customerName,
      staff: body.staff || undefined,
      staffName: body.staffName || '',
      items,
      ...totals,
      taxRate,
      payments,
      paid: body.paid != null ? !!body.paid : paidAmount >= totals.total - 0.01,
      status,
      notes: body.notes || '',
      offlineId: body.offlineId || undefined,
    });

    if (status === 'completed') await deductStock(sale);
    res.status(201).json(sale);
  } catch (e) {
    next(e);
  }
});

// Update a draft (or convert draft -> completed)
router.put('/:id', async (req, res, next) => {
  try {
    const sale = await Sale.findById(req.params.id);
    if (!sale) return res.status(404).json({ error: 'Sale not found' });
    if (sale.status !== 'draft')
      return res.status(400).json({ error: 'Only drafts can be edited. Void the sale instead.' });

    const body = req.body || {};
    const items = await buildItems(body.items || sale.items);
    const taxRate = body.taxRate != null ? Number(body.taxRate) : sale.taxRate;
    const totals = computeTotals(items, Number(body.orderDiscount) || 0, taxRate);
    const payments = (body.payments || sale.payments).filter((p) => p.amount > 0);
    const paidAmount = payments.reduce((s, p) => s + p.amount, 0);
    const newStatus = body.status === 'completed' ? 'completed' : 'draft';

    if (newStatus === 'completed') {
      const stockErr = await checkStock(items);
      if (stockErr && !body.allowNegativeStock) return res.status(400).json({ error: stockErr });
    }

    let customerName = body.customerName || sale.customerName;
    if (body.customer) {
      const c = await Customer.findById(body.customer).lean();
      if (c) customerName = c.name;
    }

    Object.assign(sale, {
      customer: body.customer || sale.customer,
      customerName,
      staff: body.staff || sale.staff,
      staffName: body.staffName != null ? body.staffName : sale.staffName,
      items,
      ...totals,
      taxRate,
      payments,
      paid: body.paid != null ? !!body.paid : paidAmount >= totals.total - 0.01,
      status: newStatus,
      notes: body.notes != null ? body.notes : sale.notes,
    });
    await sale.save();
    if (newStatus === 'completed') await deductStock(sale);
    res.json(sale);
  } catch (e) {
    next(e);
  }
});

// Toggle / set paid status (the red/green switch)
router.patch('/:id/paid', async (req, res, next) => {
  try {
    const sale = await Sale.findById(req.params.id);
    if (!sale) return res.status(404).json({ error: 'Sale not found' });
    sale.paid = req.body.paid != null ? !!req.body.paid : !sale.paid;
    if (sale.paid && !sale.payments.length) {
      sale.payments = [{ method: req.body.method || 'Cash', amount: sale.total }];
    }
    await sale.save();
    res.json(sale);
  } catch (e) {
    next(e);
  }
});

// Record an additional payment against an unpaid sale
router.post('/:id/payments', async (req, res, next) => {
  try {
    const sale = await Sale.findById(req.params.id);
    if (!sale) return res.status(404).json({ error: 'Sale not found' });
    const { method, amount } = req.body;
    if (!amount || amount <= 0) return res.status(400).json({ error: 'Amount must be positive' });
    sale.payments.push({ method: method || 'Cash', amount: Number(amount) });
    const paidAmount = sale.payments.reduce((s, p) => s + p.amount, 0);
    sale.paid = paidAmount >= sale.total - 0.01;
    await sale.save();
    res.json(sale);
  } catch (e) {
    next(e);
  }
});

// Void a sale (returns stock). Drafts are deleted outright.
router.delete('/:id', async (req, res, next) => {
  try {
    const sale = await Sale.findById(req.params.id);
    if (!sale) return res.status(404).json({ error: 'Sale not found' });
    if (sale.status === 'draft') {
      await sale.deleteOne();
      return res.json({ ok: true, deleted: true });
    }
    if (sale.status === 'void') return res.status(400).json({ error: 'Sale is already void' });
    sale.status = 'void';
    await sale.save();
    await restoreStock(sale);
    res.json({ ok: true, voided: true });
  } catch (e) {
    next(e);
  }
});

module.exports = router;
