const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { CLUSTER_IDS } = require('../config/clusters');
const Company = require('../models/Company');
const UserAccount = require('../models/UserAccount');
const Customer = require('../models/Customer');
const { AppError, asyncHandler } = require('../utils/errors');

const AUTH_COOKIE_NAME = 'kottravai_token';

function signToken(payload) {
  return jwt.sign(payload, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

function setAuthCookie(res, token) {
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.nodeEnv === 'production',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.nodeEnv === 'production',
    path: '/',
  });
}

const authenticate = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const cookieToken = req.cookies?.[AUTH_COOKIE_NAME] || '';
  const token = bearerToken || cookieToken;

  if (!token) {
    throw new AppError(401, 'UNAUTHORIZED');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new AppError(401, 'UNAUTHORIZED');
  }

  let account = null;
  if (decoded.role === 'company') {
    account = await Company.findById(decoded.sub).lean();
    if (!account) throw new AppError(401, 'UNAUTHORIZED');
    if (!account.isActive) throw new AppError(403, 'ACCOUNT_INACTIVE');
    req.user = {
      id: String(account._id),
      role: 'company',
      code: account.companyCode,
      clusterId: null,
      name: account.name,
      email: account.email,
      preferredLanguage: account.preferredLanguage || 'en',
    };
  } else if (decoded.role === 'customer') {
    account = await Customer.findById(decoded.sub).lean();
    if (!account) throw new AppError(401, 'UNAUTHORIZED');
    if (!account.isActive) throw new AppError(403, 'ACCOUNT_INACTIVE');
    req.user = {
      id: String(account._id),
      role: 'customer',
      clusterId: null,
      name: account.name,
      email: account.email,
      phone: account.phone,
      address: account.address || '',
      preferredLanguage: account.preferredLanguage || 'en',
    };
  } else if (decoded.role === 'cluster_user' || decoded.role === 'super_admin') {
    account = await UserAccount.findById(decoded.sub).lean();
    if (!account) throw new AppError(401, 'UNAUTHORIZED');
    if (!account.isActive) throw new AppError(403, 'ACCOUNT_INACTIVE');
    req.user = {
      id: String(account._id),
      role: account.role,
      code: account.clusterId || 'SUPER-ADMIN',
      clusterId: account.clusterId || null,
      name: account.unitName,
      email: account.email,
      preferredLanguage: account.preferredLanguage || 'en',
    };
  } else {
    throw new AppError(401, 'UNAUTHORIZED');
  }

  const explicitLang = (req.headers['accept-language'] || '').toLowerCase();
  if (!explicitLang.startsWith('ta') && !explicitLang.startsWith('en')) {
    req.lang = req.user.preferredLanguage || 'en';
  }

  next();
});

function authorizeRoles(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return next(new AppError(403, 'FORBIDDEN'));
    }
    return next();
  };
}

function scopeByCluster({ requireCluster = true } = {}) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHORIZED'));
    }
    if (req.user.role === 'cluster_user') {
      req.clusterId = req.user.clusterId;
      return next();
    }
    if (req.user.role === 'super_admin') {
      const requested = req.query.clusterId || req.body?.clusterId || req.params?.clusterId || null;
      if (requested && !CLUSTER_IDS.includes(requested)) {
        return next(new AppError(400, 'CLUSTER_REQUIRED', { validClusters: CLUSTER_IDS }));
      }
      if (requireCluster && !requested) {
        return next(new AppError(400, 'CLUSTER_REQUIRED', { validClusters: CLUSTER_IDS }));
      }
      req.clusterId = requested;
      return next();
    }
    return next(new AppError(403, 'FORBIDDEN'));
  };
}

module.exports = {
  AUTH_COOKIE_NAME,
  signToken,
  setAuthCookie,
  clearAuthCookie,
  authenticate,
  authorizeRoles,
  scopeByCluster,
};
