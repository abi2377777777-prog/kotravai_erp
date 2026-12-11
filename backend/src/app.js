const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const env = require('./config/env');
const { languageMiddleware } = require('./middleware/language');
const { apiRateLimiter } = require('./middleware/rateLimiter');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const companyRoutes = require('./routes/companyRoutes');
const stockRequestRoutes = require('./routes/stockRequestRoutes');
const customerOrderRoutes = require('./routes/customerOrderRoutes');
const erpRoutes = require('./routes/erpRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const adminRoutes = require('./routes/adminRoutes');

function parseCookiesMiddleware(req, _res, next) {
  const cookies = {};
  const header = req.headers?.cookie;
  if (header) {
    header.split(';').forEach((part) => {
      const idx = part.indexOf('=');
      if (idx > 0) {
        const key = part.slice(0, idx).trim();
        const val = part.slice(idx + 1).trim();
        try {
          cookies[key] = decodeURIComponent(val);
        } catch {
          cookies[key] = val;
        }
      }
    });
  }
  req.cookies = cookies;
  next();
}

function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.corsOrigin === '*' ? true : env.corsOrigin.split(',').map((s) => s.trim()),
      credentials: true,
    })
  );
  if (env.nodeEnv !== 'test') {
    app.use(morgan('dev'));
  }
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(parseCookiesMiddleware);
  app.use(languageMiddleware);
  app.use('/api', apiRateLimiter);

  app.get('/api/health', (req, res) => {
    res.json({
      success: true,
      service: 'kottravai-erp-server',
      language: req.lang,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api', companyRoutes);
  app.use('/api/stock-requests', stockRequestRoutes);
  app.use('/api', customerOrderRoutes);
  app.use('/api/erp', erpRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/admin', adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
