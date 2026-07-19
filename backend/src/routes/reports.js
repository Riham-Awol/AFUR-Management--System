const express = require('express');
const { Sale, Purchase, Expense, Product, Customer } = require('../models');

const router = express.Router();

function dayStart(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
function dayEnd(d) {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}
function parseRange(req, defaultDays = 30) {
  const to = req.query.to ? dayEnd(req.query.to) : dayEnd(new Date());
  const from = req.query.from
    ? dayStart(req.query.from)
    : dayStart(new Date(to.getTime() - (defaultDays - 1) * 86400000));
  return { from, to };
}
const COMPLETED = { status: 'completed' };

/* ---------------- Dashboard ---------------- */
router.get('/dashboard', async (_req, res, next) => {
  try {
    const now = new Date();
    const todayFrom = dayStart(now);
    const monthFrom = new Date(now.getFullYear(), now.getMonth(), 1);
    const d30 = new Date(now.getTime() - 29 * 86400000);

    const [todaySales, monthSales, monthExpensesAgg, unpaidAgg, last30Sales, products, draftCount] =
      await Promise.all([
        Sale.find({ ...COMPLETED, date: { $gte: todayFrom } }).lean(),
        Sale.find({ ...COMPLETED, date: { $gte: monthFrom } }).lean(),
        Expense.aggregate([
          { $match: { date: { $gte: monthFrom } } },
          { $group: { _id: null, total: { $sum: '$amount' } } },
        ]),
        Sale.aggregate([
          { $match: { ...COMPLETED, paid: false } },
          { $group: { _id: null, total: { $sum: '$total' }, count: { $sum: 1 } } },
        ]),
        Sale.find({ ...COMPLETED, date: { $gte: dayStart(d30) } }).lean(),
        Product.find({ active: { $ne: false } }).lean(),
        Sale.countDocuments({ status: 'draft' }),
      ]);

    const sum = (arr, f) => arr.reduce((t, x) => t + f(x), 0);
    const todayRevenue = sum(todaySales, (s) => s.total);
    const monthRevenue = sum(monthSales, (s) => s.total);
    const monthCogs = sum(monthSales, (s) => s.cogs || 0);
    const monthExpenses = monthExpensesAgg[0] ? monthExpensesAgg[0].total : 0;

    // 30-day daily revenue series
    const byDay = {};
    for (let i = 0; i < 30; i++) {
      const d = new Date(d30.getTime() + i * 86400000);
      byDay[d.toISOString().slice(0, 10)] = 0;
    }
    for (const s of last30Sales) {
      const key = new Date(s.date).toISOString().slice(0, 10);
      if (key in byDay) byDay[key] += s.total;
    }
    const salesSeries = Object.entries(byDay).map(([date, revenue]) => ({
      date,
      revenue: +revenue.toFixed(2),
    }));

    // Best sellers (30d) by revenue
    const perf = {};
    for (const s of last30Sales) {
      for (const it of s.items) {
        if (!perf[it.name]) perf[it.name] = { name: it.name, qty: 0, revenue: 0 };
        perf[it.name].qty += it.qty;
        perf[it.name].revenue += it.qty * it.unitPrice - (it.discount || 0);
      }
    }
    const bestSellers = Object.values(perf)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6)
      .map((p) => ({ ...p, revenue: +p.revenue.toFixed(2) }));

    // Payment method breakdown (30d)
    const byMethod = {};
    for (const s of last30Sales) {
      for (const p of s.payments) {
        byMethod[p.method] = (byMethod[p.method] || 0) + p.amount;
      }
    }
    const paymentBreakdown = Object.entries(byMethod)
      .map(([method, amount]) => ({ method, amount: +amount.toFixed(2) }))
      .sort((a, b) => b.amount - a.amount);

    const lowStock = products
      .filter((p) => p.stock <= p.reorderLevel)
      .sort((a, b) => a.stock - b.stock)
      .slice(0, 10);

    const stockValue = sum(products, (p) => p.stock * p.costPrice);

    res.json({
      today: { revenue: +todayRevenue.toFixed(2), count: todaySales.length },
      month: {
        revenue: +monthRevenue.toFixed(2),
        cogs: +monthCogs.toFixed(2),
        expenses: +monthExpenses.toFixed(2),
        profit: +(monthRevenue - monthCogs - monthExpenses).toFixed(2),
        count: monthSales.length,
      },
      unpaid: {
        total: unpaidAgg[0] ? +unpaidAgg[0].total.toFixed(2) : 0,
        count: unpaidAgg[0] ? unpaidAgg[0].count : 0,
      },
      drafts: draftCount,
      stockValue: +stockValue.toFixed(2),
      productCount: products.length,
      salesSeries,
      bestSellers,
      paymentBreakdown,
      lowStock,
    });
  } catch (e) {
    next(e);
  }
});

/* ---------------- P&L / summary ---------------- */
router.get('/pnl', async (req, res, next) => {
  try {
    const { from, to } = parseRange(req);
    const [sales, expenses] = await Promise.all([
      Sale.find({ ...COMPLETED, date: { $gte: from, $lte: to } }).lean(),
      Expense.find({ date: { $gte: from, $lte: to } }).lean(),
    ]);
    const revenue = sales.reduce((t, s) => t + s.total, 0);
    const tax = sales.reduce((t, s) => t + (s.tax || 0), 0);
    const discounts = sales.reduce((t, s) => t + (s.discountTotal || 0), 0);
    const cogs = sales.reduce((t, s) => t + (s.cogs || 0), 0);
    const byCategory = {};
    for (const e of expenses) {
      byCategory[e.category] = (byCategory[e.category] || 0) + e.amount;
    }
    const expenseTotal = expenses.reduce((t, e) => t + e.amount, 0);
    const grossProfit = revenue - tax - cogs;
    res.json({
      from,
      to,
      salesCount: sales.length,
      revenue: +revenue.toFixed(2),
      taxCollected: +tax.toFixed(2),
      discounts: +discounts.toFixed(2),
      cogs: +cogs.toFixed(2),
      grossProfit: +grossProfit.toFixed(2),
      expenses: Object.entries(byCategory).map(([category, amount]) => ({
        category,
        amount: +amount.toFixed(2),
      })),
      expenseTotal: +expenseTotal.toFixed(2),
      netProfit: +(grossProfit - expenseTotal).toFixed(2),
    });
  } catch (e) {
    next(e);
  }
});

/* ---------------- Sales trends ---------------- */
router.get('/trends', async (req, res, next) => {
  try {
    const granularity = ['day', 'week', 'month'].includes(req.query.granularity)
      ? req.query.granularity
      : 'day';
    const { from, to } = parseRange(req, granularity === 'month' ? 365 : granularity === 'week' ? 84 : 30);
    const sales = await Sale.find({ ...COMPLETED, date: { $gte: from, $lte: to } }).lean();

    function bucket(d) {
      const date = new Date(d);
      if (granularity === 'month') return date.toISOString().slice(0, 7);
      if (granularity === 'week') {
        const monday = new Date(date);
        const day = (date.getDay() + 6) % 7;
        monday.setDate(date.getDate() - day);
        return monday.toISOString().slice(0, 10);
      }
      return date.toISOString().slice(0, 10);
    }

    const buckets = {};
    for (const s of sales) {
      const key = bucket(s.date);
      if (!buckets[key]) buckets[key] = { period: key, revenue: 0, profit: 0, count: 0 };
      buckets[key].revenue += s.total;
      buckets[key].profit += s.total - (s.tax || 0) - (s.cogs || 0);
      buckets[key].count += 1;
    }
    const series = Object.values(buckets)
      .sort((a, b) => a.period.localeCompare(b.period))
      .map((b) => ({ ...b, revenue: +b.revenue.toFixed(2), profit: +b.profit.toFixed(2) }));
    res.json({ granularity, from, to, series });
  } catch (e) {
    next(e);
  }
});

/* ---------------- Best sellers ---------------- */
router.get('/best-sellers', async (req, res, next) => {
  try {
    const { from, to } = parseRange(req);
    const by = req.query.by === 'qty' ? 'qty' : 'revenue';
    const sales = await Sale.find({ ...COMPLETED, date: { $gte: from, $lte: to } }).lean();
    const perf = {};
    for (const s of sales) {
      for (const it of s.items) {
        const key = it.product ? String(it.product) : it.name;
        if (!perf[key]) perf[key] = { name: it.name, code: it.code, qty: 0, revenue: 0, profit: 0 };
        perf[key].qty += it.qty;
        perf[key].revenue += it.qty * it.unitPrice - (it.discount || 0);
        perf[key].profit += it.qty * (it.unitPrice - (it.unitCost || 0)) - (it.discount || 0);
      }
    }
    const list = Object.values(perf)
      .sort((a, b) => b[by] - a[by])
      .slice(0, 20)
      .map((p) => ({
        ...p,
        revenue: +p.revenue.toFixed(2),
        profit: +p.profit.toFixed(2),
      }));
    res.json(list);
  } catch (e) {
    next(e);
  }
});

/* ---------------- Slow movers ---------------- */
router.get('/slow-movers', async (req, res, next) => {
  try {
    const days = Number(req.query.days) || 60;
    const since = new Date(Date.now() - days * 86400000);
    const [sales, products] = await Promise.all([
      Sale.find({ ...COMPLETED, date: { $gte: since } }).lean(),
      Product.find({ active: { $ne: false }, stock: { $gt: 0 } }).lean(),
    ]);
    const soldQty = {};
    for (const s of sales) {
      for (const it of s.items) {
        if (it.product) soldQty[String(it.product)] = (soldQty[String(it.product)] || 0) + it.qty;
      }
    }
    const list = products
      .map((p) => ({
        _id: p._id,
        code: p.code,
        name: p.name,
        category: p.category,
        stock: p.stock,
        soldInPeriod: soldQty[String(p._id)] || 0,
        stockValue: +(p.stock * p.costPrice).toFixed(2),
      }))
      .filter((p) => p.soldInPeriod === 0 || p.stock / Math.max(p.soldInPeriod, 1) > 3)
      .sort((a, b) => a.soldInPeriod - b.soldInPeriod || b.stockValue - a.stockValue)
      .slice(0, 30);
    res.json({ days, list });
  } catch (e) {
    next(e);
  }
});

/* ---------------- New vs returning customers ---------------- */
router.get('/customers', async (req, res, next) => {
  try {
    const { from, to } = parseRange(req);
    const sales = await Sale.find({ ...COMPLETED, date: { $gte: from, $lte: to }, customer: { $ne: null } }).lean();
    const customerIds = [...new Set(sales.map((s) => String(s.customer)))];
    let newCount = 0;
    let returningCount = 0;
    for (const id of customerIds) {
      const before = await Sale.countDocuments({ customer: id, status: 'completed', date: { $lt: from } });
      if (before > 0) returningCount++;
      else newCount++;
    }
    const walkIns = await Sale.countDocuments({
      ...COMPLETED,
      date: { $gte: from, $lte: to },
      customer: null,
    });
    res.json({ from, to, newCustomers: newCount, returningCustomers: returningCount, walkInSales: walkIns });
  } catch (e) {
    next(e);
  }
});

/* ---------------- Daily summary (Z-report) ---------------- */
router.get('/daily', async (req, res, next) => {
  try {
    const date = req.query.date ? new Date(req.query.date) : new Date();
    const from = dayStart(date);
    const to = dayEnd(date);
    const [sales, expenses] = await Promise.all([
      Sale.find({ ...COMPLETED, date: { $gte: from, $lte: to } }).sort({ date: 1 }).lean(),
      Expense.find({ date: { $gte: from, $lte: to } }).lean(),
    ]);
    const revenue = sales.reduce((t, s) => t + s.total, 0);
    const tax = sales.reduce((t, s) => t + (s.tax || 0), 0);
    const cogs = sales.reduce((t, s) => t + (s.cogs || 0), 0);
    const byMethod = {};
    for (const s of sales) {
      for (const p of s.payments) byMethod[p.method] = (byMethod[p.method] || 0) + p.amount;
    }
    const expenseTotal = expenses.reduce((t, e) => t + e.amount, 0);
    res.json({
      date: from,
      salesCount: sales.length,
      revenue: +revenue.toFixed(2),
      tax: +tax.toFixed(2),
      cogs: +cogs.toFixed(2),
      grossProfit: +(revenue - tax - cogs).toFixed(2),
      payments: Object.entries(byMethod).map(([method, amount]) => ({
        method,
        amount: +amount.toFixed(2),
      })),
      unpaidToday: sales.filter((s) => !s.paid).reduce((t, s) => t + s.total, 0),
      expenses,
      expenseTotal: +expenseTotal.toFixed(2),
      sales,
    });
  } catch (e) {
    next(e);
  }
});

module.exports = router;
