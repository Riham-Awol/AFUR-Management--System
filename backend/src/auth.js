const express = require('express');
const jwt = require('jsonwebtoken');

const router = express.Router();

// Single hard-coded admin (overridable via env for deployment)
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'afuradmin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Afur@2026';
const JWT_SECRET = process.env.JWT_SECRET || 'afur-import-plc-dev-secret';

router.post('/login', (req, res) => {
  const { username, password } = req.body || {};
  if (username === ADMIN_USERNAME && password === ADMIN_PASSWORD) {
    const token = jwt.sign({ sub: 'admin', name: 'AFUR Admin' }, JWT_SECRET, {
      expiresIn: '12h',
    });
    return res.json({ token, name: 'AFUR Admin' });
  }
  return res.status(401).json({ error: 'Invalid username or password' });
});

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Not authenticated' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    return next();
  } catch (e) {
    return res.status(401).json({ error: 'Session expired, please log in again' });
  }
}

module.exports = { router, requireAuth };
