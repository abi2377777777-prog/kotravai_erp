const path = require('path');
const dotenv = require('dotenv');

// Load server/.env first, fallback to root .env
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

module.exports = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '5000', 10),
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/kottravai_erp?replicaSet=rs0',
  jwtSecret: process.env.JWT_SECRET || 'kottravai-dev-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  corsOrigin: process.env.CORS_ORIGIN || '*',
  rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10),
  rateLimitMax: parseInt(process.env.RATE_LIMIT_MAX || '300', 10),
  aiServiceUrl: process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000',
  aiServiceTimeoutMs: parseInt(process.env.AI_SERVICE_TIMEOUT_MS || '8000', 10),
  superAdmin: {
    email: process.env.SUPER_ADMIN_EMAIL || 'admin@kottravai.ai',
    password: process.env.SUPER_ADMIN_PASSWORD || 'KottravaiAdmin@2026',
    name: process.env.SUPER_ADMIN_NAME || 'Kottravai Super Admin',
  },
};
