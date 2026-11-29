const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const { JWT_SECRET } = require('../middleware/auth');
const { sanitizeStr } = require('../utils/validation');

const CHALLENGE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const SESSION_TTL_MS = 20 * 60 * 1000;  // 20 minutes

const signPayload = (obj) => {
  const payload = Buffer.from(JSON.stringify(obj)).toString('base64url');
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
};

const verifySignedToken = (token) => {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', JWT_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);

  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
};

// GET /api/contact/challenge - Issue signed math challenge (answer never sent to client)
router.get('/challenge', (req, res) => {
  const num1 = Math.floor(Math.random() * 12) + 3;
  const num2 = Math.floor(Math.random() * 9) + 2;
  const isAddition = Math.random() > 0.3;

  let question;
  let answer;
  if (isAddition) {
    question = `${num1} + ${num2}`;
    answer = num1 + num2;
  } else {
    const high = Math.max(num1, num2);
    const low = Math.min(num1, num2);
    const safeHigh = high === low ? high + 3 : high;
    question = `${safeHigh} - ${low}`;
    answer = safeHigh - low;
  }

  const challengeToken = signPayload({
    a: answer,
    exp: Date.now() + CHALLENGE_TTL_MS,
    nonce: crypto.randomBytes(8).toString('hex')
  });

  return res.json({ question, challengeToken });
});

// POST /api/contact/verify - Verify human challenge or session token & return WhatsApp redirect URL
router.post('/verify', (req, res) => {
  const { challengeToken, answer, verifiedToken, message, hpField } = req.body || {};

  // Honeypot check: bots that auto-fill hidden fields are rejected
  if (hpField && String(hpField).trim().length > 0) {
    return res.status(400).json({ success: false, message: 'Verification rejected.' });
  }

  const whatsappNumber = (process.env.WHATSAPP_NUMBER || '919000000000').replace(/[^0-9]/g, '');

  const safeMsg = sanitizeStr(
    message || 'Hello The Northbengal Buzz! I would like to inquire about a tour package or tea products.',
    600
  );
  const waUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(safeMsg)}`;

  // Path 1: Returning verified session within TTL
  if (verifiedToken) {
    const sessionData = verifySignedToken(verifiedToken);
    if (sessionData && sessionData.verified === true) {
      return res.json({ success: true, url: waUrl, verifiedToken });
    }
    return res.status(401).json({ success: false, message: 'Verification session expired. Please complete the check again.' });
  }

  // Path 2: Solve signed math challenge
  const challengeData = verifySignedToken(challengeToken);
  if (!challengeData || typeof challengeData.a !== 'number') {
    return res.status(400).json({ success: false, message: 'Challenge expired or invalid. Please refresh and try again.' });
  }

  const parsedAnswer = parseInt(String(answer ?? '').trim(), 10);
  if (Number.isNaN(parsedAnswer) || parsedAnswer !== challengeData.a) {
    return res.status(400).json({ success: false, message: 'Incorrect answer. Please try again.' });
  }

  const newVerifiedToken = signPayload({
    verified: true,
    exp: Date.now() + SESSION_TTL_MS
  });

  return res.json({
    success: true,
    url: waUrl,
    verifiedToken: newVerifiedToken
  });
});

module.exports = router;
