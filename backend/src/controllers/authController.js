const Company = require('../models/Company');
const UserAccount = require('../models/UserAccount');
const Customer = require('../models/Customer');
const { generateCode } = require('../models/Counter');
const { signToken, setAuthCookie, clearAuthCookie } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../utils/errors');
const { sendSuccess } = require('../utils/i18n');

/**
 * 1. COMPANY PORTAL: Public registration + Login (email + password)
 */
const registerCompany = asyncHandler(async (req, res) => {
  const { name, email, password, address, phone, gstNumber, description, logo, preferredLanguage } = req.body;
  const normalizedEmail = email.toLowerCase().trim();

  const existing = await Company.findOne({ email: normalizedEmail });
  if (existing) {
    throw new AppError(409, 'EMAIL_ALREADY_EXISTS');
  }

  const companyCode = await generateCode('company_code', 'KOT-C-', 4);
  const passwordHash = await Company.hashPassword(password);

  const company = await Company.create({
    companyCode,
    name,
    email: normalizedEmail,
    passwordHash,
    address,
    phone,
    gstNumber,
    description: description || '',
    logo: logo || '',
    preferredLanguage: preferredLanguage || req.lang || 'en',
  });

  const token = signToken({
    sub: String(company._id),
    role: 'company',
    code: company.companyCode,
    preferredLanguage: company.preferredLanguage,
  });
  setAuthCookie(res, token);

  return sendSuccess(res, req, {
    statusCode: 201,
    messageCode: 'COMPANY_REGISTERED',
    data: {
      token,
      company: {
        id: company._id,
        companyCode: company.companyCode,
        name: company.name,
        email: company.email,
        address: company.address,
        phone: company.phone,
        gstNumber: company.gstNumber,
        description: company.description,
        logo: company.logo,
        preferredLanguage: company.preferredLanguage,
      },
    },
  });
});

const loginCompany = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const company = await Company.findOne({ email: email.toLowerCase().trim() }).select('+passwordHash');

  if (!company || !(await company.comparePassword(password))) {
    throw new AppError(401, 'INVALID_CREDENTIALS');
  }
  if (!company.isActive) {
    throw new AppError(403, 'ACCOUNT_INACTIVE');
  }

  const token = signToken({
    sub: String(company._id),
    role: 'company',
    code: company.companyCode,
    preferredLanguage: company.preferredLanguage,
  });
  setAuthCookie(res, token);

  return sendSuccess(res, req, {
    messageCode: 'AUTH_LOGIN_SUCCESS',
    data: {
      token,
      user: {
        id: company._id,
        role: 'company',
        companyCode: company.companyCode,
        name: company.name,
        email: company.email,
        preferredLanguage: company.preferredLanguage,
      },
    },
  });
});

/**
 * 2. USER PORTAL (Cluster Artisan Units): Login scoped by clusterId
 */
const loginClusterUser = asyncHandler(async (req, res) => {
  const { email, password, clusterId } = req.body;
  const query = { email: email.toLowerCase().trim(), role: 'cluster_user' };
  if (clusterId) {
    query.clusterId = clusterId;
  }

  const account = await UserAccount.findOne(query).select('+passwordHash');
  if (!account || !(await account.comparePassword(password))) {
    throw new AppError(401, 'INVALID_CREDENTIALS');
  }
  if (!account.isActive) {
    throw new AppError(403, 'ACCOUNT_INACTIVE');
  }

  const token = signToken({
    sub: String(account._id),
    role: 'cluster_user',
    clusterId: account.clusterId,
    preferredLanguage: account.preferredLanguage,
  });
  setAuthCookie(res, token);

  return sendSuccess(res, req, {
    messageCode: 'AUTH_LOGIN_SUCCESS',
    data: {
      token,
      user: {
        id: account._id,
        role: account.role,
        clusterId: account.clusterId,
        unitName: account.unitName,
        unitNameTa: account.unitNameTa,
        email: account.email,
        preferredLanguage: account.preferredLanguage,
      },
    },
  });
});

/**
 * 3. CUSTOMER PORTAL: Public registration + Login with Email + password (HttpOnly cookie)
 */
const registerCustomer = asyncHandler(async (req, res) => {
  const { name, email, phone, password, address, preferredLanguage } = req.body;
  const normalizedEmail = email.toLowerCase().trim();

  const existing = await Customer.findOne({ email: normalizedEmail });
  if (existing) {
    throw new AppError(409, 'EMAIL_ALREADY_EXISTS');
  }

  const passwordHash = await Customer.hashPassword(password);

  const customer = await Customer.create({
    name,
    email: normalizedEmail,
    phone,
    passwordHash,
    address: address || '',
    preferredLanguage: preferredLanguage || req.lang || 'en',
  });

  const token = signToken({
    sub: String(customer._id),
    role: 'customer',
    preferredLanguage: customer.preferredLanguage,
  });
  setAuthCookie(res, token);

  return sendSuccess(res, req, {
    statusCode: 201,
    messageCode: 'CUSTOMER_REGISTERED',
    data: {
      customer: {
        id: customer._id,
        role: 'customer',
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
        address: customer.address,
        preferredLanguage: customer.preferredLanguage,
      },
    },
  });
});

const loginCustomer = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const normalizedEmail = (email || '').trim().toLowerCase();

  const customer = await Customer.findOne({ email: normalizedEmail }).select('+passwordHash');
  if (!customer || !(await customer.comparePassword(password))) {
    throw new AppError(401, 'INVALID_CREDENTIALS');
  }
  if (!customer.isActive) {
    throw new AppError(403, 'ACCOUNT_INACTIVE');
  }

  const token = signToken({
    sub: String(customer._id),
    role: 'customer',
    preferredLanguage: customer.preferredLanguage,
  });
  setAuthCookie(res, token);

  return sendSuccess(res, req, {
    messageCode: 'AUTH_LOGIN_SUCCESS',
    data: {
      user: {
        id: customer._id,
        role: 'customer',
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
        address: customer.address || '',
        preferredLanguage: customer.preferredLanguage,
      },
    },
  });
});

/**
 * 4. SUPER ADMIN PORTAL (Kottravai)
 */
const loginSuperAdmin = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const admin = await UserAccount.findOne({
    email: email.toLowerCase().trim(),
    role: 'super_admin',
  }).select('+passwordHash');

  if (!admin || !(await admin.comparePassword(password))) {
    throw new AppError(401, 'INVALID_CREDENTIALS');
  }
  if (!admin.isActive) {
    throw new AppError(403, 'ACCOUNT_INACTIVE');
  }

  const token = signToken({
    sub: String(admin._id),
    role: 'super_admin',
    preferredLanguage: admin.preferredLanguage,
  });
  setAuthCookie(res, token);

  return sendSuccess(res, req, {
    messageCode: 'AUTH_LOGIN_SUCCESS',
    data: {
      token,
      user: {
        id: admin._id,
        role: admin.role,
        name: admin.unitName,
        email: admin.email,
        preferredLanguage: admin.preferredLanguage,
      },
    },
  });
});

const getProfile = asyncHandler(async (req, res) => {
  return sendSuccess(res, req, {
    messageCode: 'PROFILE_FETCHED',
    data: req.user,
  });
});

const updatePreferredLanguage = asyncHandler(async (req, res) => {
  const { preferredLanguage } = req.body;
  const { role, id } = req.user;

  if (role === 'company') {
    await Company.findByIdAndUpdate(id, { preferredLanguage });
  } else if (role === 'customer') {
    await Customer.findByIdAndUpdate(id, { preferredLanguage });
  } else {
    await UserAccount.findByIdAndUpdate(id, { preferredLanguage });
  }

  req.lang = preferredLanguage;
  return sendSuccess(res, req, {
    messageCode: 'LANGUAGE_UPDATED',
    data: { preferredLanguage },
  });
});

const logout = asyncHandler(async (req, res) => {
  clearAuthCookie(res);
  return sendSuccess(res, req, {
    messageCode: 'AUTH_LOGIN_SUCCESS',
    data: { loggedOut: true },
    extraMessages: {
      en: 'Logged out successfully.',
      ta: 'வெற்றிகரமாக வெளியேறினீர்கள்.',
    },
  });
});

module.exports = {
  registerCompany,
  loginCompany,
  loginClusterUser,
  registerCustomer,
  loginCustomer,
  loginSuperAdmin,
  getProfile,
  updatePreferredLanguage,
  logout,
};
