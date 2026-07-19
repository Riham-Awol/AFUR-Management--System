require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const { router: authRouter, requireAuth } = require('./src/auth');
const products = require('./src/routes/products');
const sales = require('./src/routes/sales');
const purchases = require('./src/routes/purchases');
const expenses = require('./src/routes/expenses');
const { customers, suppliers, staff } = require('./src/routes/parties');
const shifts = require('./src/routes/shifts');
const reports = require('./src/routes/reports');

const app = express();

const allowed = (process.env.CORS_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
app.use(
  cors({
    origin(origin, cb) {
      // allow non-browser tools, localhost, configured origins, and Vercel previews
      if (
        !origin ||
        /^http:\/\/localhost(:\d+)?$/.test(origin) ||
        /^http:\/\/127\.0\.0\.1(:\d+)?$/.test(origin) ||
        allowed.includes(origin) ||
        /\.vercel\.app$/.test(new URL(origin).hostname)
      ) {
        return cb(null, true);
      }
      return cb(null, false);
    },
  })
);
app.use(express.json({ limit: '2mb' }));

app.get('/health', (_req, res) => res.json({ ok: true, name: 'AFUR Import PLC API' }));

app.use('/api/auth', authRouter);
app.use('/api/products', requireAuth, products);
app.use('/api/sales', requireAuth, sales);
app.use('/api/purchases', requireAuth, purchases);
app.use('/api/expenses', requireAuth, expenses);
app.use('/api/customers', requireAuth, customers);
app.use('/api/suppliers', requireAuth, suppliers);
app.use('/api/staff', requireAuth, staff);
app.use('/api/shifts', requireAuth, shifts);
app.use('/api/reports', requireAuth, reports);

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Server error' });
});

const PORT = process.env.PORT || 4000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/afur';

mongoose
  .connect(MONGO_URI)
  .then(() => {
    app.listen(PORT, () => console.log(`AFUR API running on :${PORT}`));
  })
  .catch((err) => {
    console.error('Mongo connection failed:', err.message);
    process.exit(1);
  });
