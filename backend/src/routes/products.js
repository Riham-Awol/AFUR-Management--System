const express = require('express');
const { Product, StockMovement } = require('../models');

const router = express.Router();

// List with search + filters
router.get('/', async (req, res, next) => {
  try {
    const { q, category, lowStock } = req.query;
    const filter = { active: { $ne: false } };
    if (category) filter.category = category;
    if (q) {
      const rx = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: rx }, { code: rx }, { vehicle: rx }, { category: rx }];
    }
    let products = await Product.find(filter).sort({ name: 1 }).lean();
    if (lowStock === 'true') {
      products = products.filter((p) => p.stock <= p.reorderLevel);
    }
    res.json(products);
  } catch (e) {
    next(e);
  }
});

router.get('/categories', async (_req, res, next) => {
  try {
    const cats = await Product.distinct('category', { active: { $ne: false } });
    res.json(cats.sort());
  } catch (e) {
    next(e);
  }
});

router.get('/:id/movements', async (req, res, next) => {
  try {
    const moves = await StockMovement.find({ product: req.params.id })
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    res.json(moves);
  } catch (e) {
    next(e);
  }
});

// Create — initial stock recorded as a movement
router.post('/', async (req, res, next) => {
  try {
    const body = req.body;
    const product = await Product.create(body);
    if (product.stock > 0) {
      await StockMovement.create({
        product: product._id,
        productName: product.name,
        type: 'initial',
        qty: product.stock,
        note: 'Opening stock',
      });
    }
    res.status(201).json(product);
  } catch (e) {
    if (e.code === 11000) return res.status(400).json({ error: 'Product code already exists' });
    next(e);
  }
});

// Update (stock changes should go through /adjust, purchases, or sales)
router.put('/:id', async (req, res, next) => {
  try {
    const { stock, ...rest } = req.body; // ignore direct stock edits here
    const product = await Product.findByIdAndUpdate(req.params.id, rest, {
      new: true,
      runValidators: true,
    });
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json(product);
  } catch (e) {
    if (e.code === 11000) return res.status(400).json({ error: 'Product code already exists' });
    next(e);
  }
});

// Manual stock adjustment / correction / transfer
router.post('/:id/adjust', async (req, res, next) => {
  try {
    const { qty, note, type, fromLocation, toLocation } = req.body;
    const delta = Number(qty);
    if (!delta || Number.isNaN(delta)) return res.status(400).json({ error: 'qty must be a non-zero number' });
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ error: 'Product not found' });
    if (product.stock + delta < 0)
      return res.status(400).json({ error: `Only ${product.stock} in stock` });
    product.stock += delta;
    if (type === 'transfer' && toLocation) product.location = toLocation;
    await product.save();
    await StockMovement.create({
      product: product._id,
      productName: product.name,
      type: type === 'transfer' ? 'transfer' : 'adjustment',
      qty: delta,
      fromLocation,
      toLocation,
      note: note || '',
    });
    res.json(product);
  } catch (e) {
    next(e);
  }
});

// Soft delete
router.delete('/:id', async (req, res, next) => {
  try {
    const product = await Product.findByIdAndUpdate(req.params.id, { active: false }, { new: true });
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

module.exports = router;
