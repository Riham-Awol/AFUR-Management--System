const express = require('express');
const { Shift, Sale, Staff } = require('../models');

const router = express.Router();

router.get('/', async (_req, res, next) => {
  try {
    const shifts = await Shift.find().sort({ openedAt: -1 }).limit(200).lean();
    res.json(shifts);
  } catch (e) {
    next(e);
  }
});

router.get('/open', async (_req, res, next) => {
  try {
    const shift = await Shift.findOne({ status: 'open' }).lean();
    res.json(shift || null);
  } catch (e) {
    next(e);
  }
});

// Open the drawer
router.post('/open', async (req, res, next) => {
  try {
    const existing = await Shift.findOne({ status: 'open' });
    if (existing) return res.status(400).json({ error: 'A shift is already open — close it first' });
    let staffName = req.body.staffName || '';
    if (req.body.staff) {
      const s = await Staff.findById(req.body.staff).lean();
      if (s) staffName = s.name;
    }
    const shift = await Shift.create({
      staff: req.body.staff || undefined,
      staffName,
      openingCash: Number(req.body.openingCash) || 0,
      notes: req.body.notes || '',
    });
    res.status(201).json(shift);
  } catch (e) {
    next(e);
  }
});

// Close the drawer — expected cash = opening + cash payments on completed sales during the shift
router.post('/:id/close', async (req, res, next) => {
  try {
    const shift = await Shift.findById(req.params.id);
    if (!shift) return res.status(404).json({ error: 'Shift not found' });
    if (shift.status === 'closed') return res.status(400).json({ error: 'Shift already closed' });

    const now = new Date();
    const sales = await Sale.find({
      status: 'completed',
      date: { $gte: shift.openedAt, $lte: now },
    }).lean();
    let cashIn = 0;
    for (const s of sales) {
      for (const p of s.payments) {
        if (p.method === 'Cash') cashIn += p.amount;
      }
    }
    const closingCash = Number(req.body.closingCash) || 0;
    shift.closedAt = now;
    shift.closingCash = closingCash;
    shift.expectedCash = +(shift.openingCash + cashIn).toFixed(2);
    shift.difference = +(closingCash - shift.expectedCash).toFixed(2);
    shift.status = 'closed';
    if (req.body.notes) shift.notes = req.body.notes;
    await shift.save();
    res.json(shift);
  } catch (e) {
    next(e);
  }
});

module.exports = router;
