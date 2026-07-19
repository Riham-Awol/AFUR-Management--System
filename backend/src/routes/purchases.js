const express = require('express');
const { Purchase, Product, StockMovement, Supplier, nextNumber } = require('../models');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const { from, to, status, supplier, q } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (supplier) filter.supplier = supplier;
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
      filter.$or = [{ number: rx }, { supplierName: rx }, { 'items.name': rx }];
    }
    const purchases = await Purchase.find(filter).sort({ date: -1 }).limit(500).lean();
    res.json(purchases);
  } catch (e) {
    next(e);
  }
});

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
      unitCost: raw.unitCost != null ? Number(raw.unitCost) : product ? product.costPrice : 0,
    });
  }
  return items;
}

async function receiveStock(purchase) {
  for (const it of purchase.items) {
    if (!it.product) continue;
    // update stock and latest cost price
    await Product.updateOne(
      { _id: it.product },
      { $inc: { stock: it.qty }, $set: { costPrice: it.unitCost } }
    );
    await StockMovement.create({
      product: it.product,
      productName: it.name,
      type: 'purchase',
      qty: it.qty,
      refNumber: purchase.number,
    });
  }
}

// Create PO. status:'received' receives stock immediately (direct purchase).
router.post('/', async (req, res, next) => {
  try {
    const body = req.body || {};
    const items = await buildItems(body.items);
    if (!items.length) return res.status(400).json({ error: 'Purchase needs at least one item' });
    const total = items.reduce((s, it) => s + it.qty * it.unitCost, 0);

    let supplierName = body.supplierName || '';
    if (body.supplier) {
      const s = await Supplier.findById(body.supplier).lean();
      if (s) supplierName = s.name;
    }

    const status = body.status === 'received' ? 'received' : 'ordered';
    const purchase = await Purchase.create({
      number: await nextNumber('purchase', 'PUR'),
      date: body.date ? new Date(body.date) : new Date(),
      supplier: body.supplier || undefined,
      supplierName,
      items,
      total: +total.toFixed(2),
      status,
      receivedAt: status === 'received' ? new Date() : undefined,
      paid: !!body.paid,
      notes: body.notes || '',
    });
    if (status === 'received') await receiveStock(purchase);
    res.status(201).json(purchase);
  } catch (e) {
    next(e);
  }
});

// Receive an ordered PO -> adds stock
router.post('/:id/receive', async (req, res, next) => {
  try {
    const purchase = await Purchase.findById(req.params.id);
    if (!purchase) return res.status(404).json({ error: 'Purchase not found' });
    if (purchase.status === 'received') return res.status(400).json({ error: 'Already received' });
    if (purchase.status === 'cancelled') return res.status(400).json({ error: 'PO was cancelled' });
    purchase.status = 'received';
    purchase.receivedAt = new Date();
    await purchase.save();
    await receiveStock(purchase);
    res.json(purchase);
  } catch (e) {
    next(e);
  }
});

router.patch('/:id/paid', async (req, res, next) => {
  try {
    const purchase = await Purchase.findById(req.params.id);
    if (!purchase) return res.status(404).json({ error: 'Purchase not found' });
    purchase.paid = req.body.paid != null ? !!req.body.paid : !purchase.paid;
    await purchase.save();
    res.json(purchase);
  } catch (e) {
    next(e);
  }
});

// Cancel an unreceived PO; received purchases can't be deleted (stock already in)
router.delete('/:id', async (req, res, next) => {
  try {
    const purchase = await Purchase.findById(req.params.id);
    if (!purchase) return res.status(404).json({ error: 'Purchase not found' });
    if (purchase.status === 'received')
      return res.status(400).json({ error: 'Received purchases cannot be deleted — adjust stock instead' });
    purchase.status = 'cancelled';
    await purchase.save();
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

module.exports = router;
