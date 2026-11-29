require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');

const authRoutes = require('./routes/authRoutes');
const packageRoutes = require('./routes/packageRoutes');
const reviewRoutes = require('./routes/reviewRoutes');
const mediaRoutes = require('./routes/mediaRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const contactRoutes = require('./routes/contactRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

app.disable('x-powered-by');

// Trust reverse proxy (Netlify/Render/Railway/Nginx) for accurate req.ip rate limiting
app.set('trust proxy', 1);

// Restricted CORS configuration (automatically allows Netlify URL & Deploy Previews)
const allowedOrigins = [
  ...(process.env.CORS_ORIGIN || 'http://localhost:3000,http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  process.env.URL,
  process.env.DEPLOY_PRIME_URL
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true
  })
);

// Basic Security Headers Middleware
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

// Bounded In-Memory Rate Limiter Factory
const createRateLimiter = (windowMs, maxRequests, message) => {
  const attempts = new Map();
  return (req, res, next) => {
    const ip = req.ip || 'unknown';
    const now = Date.now();

    if (attempts.size > 5000) {
      for (const [key, val] of attempts.entries()) {
        if (now > val.resetTime) attempts.delete(key);
      }
    }

    const record = attempts.get(ip) || { count: 0, resetTime: now + windowMs };
    if (now > record.resetTime) {
      record.count = 0;
      record.resetTime = now + windowMs;
    }

    record.count += 1;
    attempts.set(ip, record);

    if (record.count > maxRequests) {
      return res.status(429).json({ success: false, message });
    }
    next();
  };
};

const loginRateLimiter = createRateLimiter(
  15 * 60 * 1000,
  8,
  'Too many login attempts from this IP. Please try again after 15 minutes.'
);

const contactVerifyLimiter = createRateLimiter(
  15 * 60 * 1000,
  15,
  'Too many verification requests from this IP. Please try again shortly.'
);

const publicSubmissionLimiter = createRateLimiter(
  15 * 60 * 1000,
  20,
  'Too many submissions from this IP. Please wait a few minutes before trying again.'
);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Mount API routes on a shared router so both local (/api/*) and Netlify Functions work seamlessly
const apiRouter = express.Router();

apiRouter.use('/auth', loginRateLimiter, authRoutes);
apiRouter.use('/packages', packageRoutes);
apiRouter.use('/reviews', (req, res, next) => {
  if (req.method === 'POST') return publicSubmissionLimiter(req, res, next);
  next();
}, reviewRoutes);
apiRouter.use('/media', (req, res, next) => {
  if (req.method === 'POST') return publicSubmissionLimiter(req, res, next);
  next();
}, mediaRoutes);
apiRouter.use('/bookings', (req, res, next) => {
  if (req.method === 'POST') return publicSubmissionLimiter(req, res, next);
  next();
}, bookingRoutes);
apiRouter.use('/contact', (req, res, next) => {
  if (req.method === 'POST') return contactVerifyLimiter(req, res, next);
  next();
}, contactRoutes);

apiRouter.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    service: 'The NorthBengal Buzz Backend REST API',
    time: new Date().toISOString()
  });
});

app.use('/api', apiRouter);
app.use('/.netlify/functions/api', apiRouter);

// Global error handler (prevents leaking stack traces)
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, message: 'Invalid JSON request payload.' });
  }
  if (err.message === 'Not allowed by CORS') {
    return res.status(403).json({ success: false, message: 'Origin not allowed by CORS policy.' });
  }
  console.error('Unhandled server error:', err);
  return res.status(500).json({ success: false, message: 'Internal server error.' });
});

// Start Express Server only when run directly (not when imported by Netlify Functions)
if (require.main === module) {
  connectDB();
  app.listen(PORT, () => {
    console.log(`🚀 Node.js Express REST API server running on: http://localhost:${PORT}/api`);
  });
}

module.exports = app;
