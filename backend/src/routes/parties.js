const express = require('express');
const { Customer, Supplier, Staff, Sale, Purchase } = require('../models');

// Generic CRUD factory for customers / suppliers / staff
function crudRouter(Model, extras = {}) {
  const router = express.Router();

  router.get('/', async (req, res, next) => {
    try {
      const { q } = req.query;
      const filter = {};
      if (q) {
        const rx = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        filter.$or = [{ name: rx }, { phone: rx }, { email: rx }];
      }
      const docs = await Model.find(filter).sort({ name: 1 }).lean();
      res.json(docs);
    } catch (e) {
      next(e);
    }
  });

  router.post('/', async (req, res, next) => {
    try {
      const doc = await Model.create(req.body);
      res.status(201).json(doc);
    } catch (e) {
      next(e);
    }
  });

  router.put('/:id', async (req, res, next) => {
    try {
      const doc = await Model.findByIdAndUpdate(req.params.id, req.body, {
        new: true,
        runValidators: true,
      });
      if (!doc) return res.status(404).json({ error: 'Not found' });
      res.json(doc);
    } catch (e) {
      next(e);
    }
  });

  router.delete('/:id', async (req, res, next) => {
    try {
      const doc = await Model.findByIdAndDelete(req.params.id);
      if (!doc) return res.status(404).json({ error: 'Not found' });
      res.json({ ok: true });
    } catch (e) {
      next(e);
    }
  });

  for (const [path, handler] of Object.entries(extras)) {
    router.get(path, handler);
  }
  return router;
}

const customers = crudRouter(Customer, {
  // Full purchase history for one customer
  '/:id/history': async (req, res, next) => {
    try {
      const sales = await Sale.find({ customer: req.params.id, status: { $ne: 'void' } })
        .sort({ date: -1 })
        .lean();
      const totalSpent = sales.filter((s) => s.status === 'completed').reduce((t, s) => t + s.total, 0);
      const items = {};
      for (const s of sales) {
        for (const it of s.items) {
          items[it.name] = (items[it.name] || 0) + it.qty;
        }
      }
      res.json({
        sales,
        totalSpent: +totalSpent.toFixed(2),
        visits: sales.length,
        itemsBought: Object.entries(items)
          .map(([name, qty]) => ({ name, qty }))
          .sort((a, b) => b.qty - a.qty),
      });
    } catch (e) {
      next(e);
    }
  },
});

const suppliers = crudRouter(Supplier, {
  '/:id/history': async (req, res, next) => {
    try {
      const purchases = await Purchase.find({ supplier: req.params.id, status: { $ne: 'cancelled' } })
        .sort({ date: -1 })
        .lean();
      const totalBought = purchases.reduce((t, p) => t + p.total, 0);
      res.json({ purchases, totalBought: +totalBought.toFixed(2), orders: purchases.length });
    } catch (e) {
      next(e);
    }
  },
});

const staff = crudRouter(Staff, {
  // Sales performance per staff member (for commissions)
  '/:id/performance': async (req, res, next) => {
    try {
      const { from, to } = req.query;
      const filter = { staff: req.params.id, status: 'completed' };
      if (from || to) {
        filter.date = {};
        if (from) filter.date.$gte = new Date(from);
        if (to) {
          const end = new Date(to);
          end.setHours(23, 59, 59, 999);
          filter.date.$lte = end;
        }
      }
      const sales = await Sale.find(filter).sort({ date: -1 }).lean();
      const revenue = sales.reduce((t, s) => t + s.total, 0);
      const staffDoc = await Staff.findById(req.params.id).lean();
      const commission = staffDoc ? +(revenue * (staffDoc.commissionRate / 100)).toFixed(2) : 0;
      res.json({ sales, count: sales.length, revenue: +revenue.toFixed(2), commission });
    } catch (e) {
      next(e);
    }
  },
});

module.exports = { customers, suppliers, staff };
