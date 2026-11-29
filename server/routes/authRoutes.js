const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { JWT_SECRET } = require('../middleware/auth');

const isProd = process.env.NODE_ENV === 'production';

const timingSafeStringCompare = (a, b) => {
  const hashA = crypto.createHash('sha256').update(String(a)).digest();
  const hashB = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(hashA, hashB);
};

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { password } = req.body || {};
  if (typeof password !== 'string' || !password) {
    return res.status(400).json({
      success: false,
      message: 'Password is required.'
    });
  }

  const passwordHash = process.env.ADMIN_PASSWORD_HASH;
  const configuredPassword = process.env.ADMIN_PASSWORD || (isProd ? '' : 'admin123');

  if (isProd && !passwordHash && !configuredPassword) {
    return res.status(503).json({
      success: false,
      message: 'Admin authentication is not configured on the server.'
    });
  }

  let isMatch = false;
  if (passwordHash) {
    isMatch = await bcrypt.compare(password, passwordHash);
  } else if (configuredPassword) {
    isMatch = timingSafeStringCompare(password, configuredPassword);
  }

  if (isMatch) {
    const token = jwt.sign({ role: 'admin', user: 'admin' }, JWT_SECRET, { expiresIn: '12h' });
    return res.json({
      success: true,
      token,
      message: 'Admin authentication successful'
    });
  }

  return res.status(401).json({
    success: false,
    message: 'Invalid Admin Password.'
  });
});

module.exports = router;
