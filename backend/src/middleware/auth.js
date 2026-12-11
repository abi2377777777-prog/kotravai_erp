const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { CLUSTER_IDS } = require('../config/clusters');
const Company = require('../models/Company');
const UserAccount = require('../models/UserAccount');
const Customer = require('../models/Customer');
const { AppError, asyncHandler } = require('../utils/errors');

const AUTH_COOKIE_NAME = 'kottravai_token';

// Generate JWT
function signToken(payload) {
  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

// Cookie settings for local development and Vercel + Render production
function getCookieOptions() {
  const isProduction = env.nodeEnv === 'production';

  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

// Set authentication cookie
function setAuthCookie(res, token) {
  res.cookie(AUTH_COOKIE_NAME, token, getCookieOptions());
}

// Clear authentication cookie
function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE_NAME, getCookieOptions());
}

// Verify JWT and authenticate user
const authenticate = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization || '';

  const bearerToken = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : '';

  const cookieToken = req.cookies?.[AUTH_COOKIE_NAME] || '';

  // Prefer Bearer token, otherwise use cookie
  const token = bearerToken || cookieToken;

  if (!token) {
    throw new AppError(401, 'UNAUTHORIZED');
  }

  let decoded;

  try {
    decoded = jwt.verify(token, env.jwtSecret);
  } catch (error) {
    throw new AppError(401, 'UNAUTHORIZED');
  }

  let account = null;

  // Company authentication
  if (decoded.role === 'company') {
    account = await Company.findById(decoded.sub).lean();

    if (!account) {
      throw new AppError(401, 'UNAUTHORIZED');
    }

    if (!account.isActive) {
      throw new AppError(403, 'ACCOUNT_INACTIVE');
    }

    req.user = {
      id: String(account._id),
      role: 'company',
      code: account.companyCode,
      clusterId: null,
      name: account.name,
      email: account.email,
      preferredLanguage: account.preferredLanguage || 'en',
    };
  }

  // Customer authentication
  else if (decoded.role === 'customer') {
    account = await Customer.findById(decoded.sub).lean();

    if (!account) {
      throw new AppError(401, 'UNAUTHORIZED');
    }

    if (!account.isActive) {
      throw new AppError(403, 'ACCOUNT_INACTIVE');
    }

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
  }

  // Cluster user and super admin authentication
  else if (
    decoded.role === 'cluster_user' ||
    decoded.role === 'super_admin'
  ) {
    account = await UserAccount.findById(decoded.sub).lean();

    if (!account) {
      throw new AppError(401, 'UNAUTHORIZED');
    }

    if (!account.isActive) {
      throw new AppError(403, 'ACCOUNT_INACTIVE');
    }

    req.user = {
      id: String(account._id),
      role: account.role,
      code: account.clusterId || 'SUPER-ADMIN',
      clusterId: account.clusterId || null,
      name: account.unitName,
      email: account.email,
      preferredLanguage: account.preferredLanguage || 'en',
    };
  }

  // Invalid role
  else {
    throw new AppError(401, 'UNAUTHORIZED');
  }

  // Language handling
  const explicitLang = (
    req.headers['accept-language'] || ''
  ).toLowerCase();

  if (
    !explicitLang.startsWith('ta') &&
    !explicitLang.startsWith('en')
  ) {
    req.lang = req.user.preferredLanguage || 'en';
  }

  next();
});

// Check allowed user roles
function authorizeRoles(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return next(new AppError(403, 'FORBIDDEN'));
    }

    return next();
  };
}

// Restrict data access by cluster
function scopeByCluster({ requireCluster = true } = {}) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHORIZED'));
    }

    // Cluster users can access only their own cluster
    if (req.user.role === 'cluster_user') {
      req.clusterId = req.user.clusterId;
      return next();
    }

    // Super admin can select a cluster
    if (req.user.role === 'super_admin') {
      const requested =
        req.query.clusterId ||
        req.body?.clusterId ||
        req.params?.clusterId ||
        null;

      if (requested && !CLUSTER_IDS.includes(requested)) {
        return next(
          new AppError(400, 'CLUSTER_REQUIRED', {
            validClusters: CLUSTER_IDS,
          })
        );
      }

      if (requireCluster && !requested) {
        return next(
          new AppError(400, 'CLUSTER_REQUIRED', {
            validClusters: CLUSTER_IDS,
          })
        );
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