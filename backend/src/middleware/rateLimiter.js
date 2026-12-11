const rateLimit = require('express-rate-limit');
const env = require('../config/env');
const { getBilingualMessage, resolveLanguage } = require('../utils/i18n');

const apiRateLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  max: env.rateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    const lang = req.lang || resolveLanguage(req);
    const messages = getBilingualMessage('RATE_LIMIT_EXCEEDED');
    return res.status(429).json({
      success: false,
      language: lang,
      messageCode: 'RATE_LIMIT_EXCEEDED',
      message: messages[lang] || messages.en,
      messages,
    });
  },
});

const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    const lang = req.lang || resolveLanguage(req);
    const messages = getBilingualMessage('RATE_LIMIT_EXCEEDED');
    return res.status(429).json({
      success: false,
      language: lang,
      messageCode: 'RATE_LIMIT_EXCEEDED',
      message: messages[lang] || messages.en,
      messages,
    });
  },
});

module.exports = { apiRateLimiter, authRateLimiter };
