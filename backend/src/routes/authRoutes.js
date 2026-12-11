const express = require('express');
const { body } = require('express-validator');
const authController = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validate');
const { authRateLimiter } = require('../middleware/rateLimiter');
const { CLUSTER_IDS } = require('../config/clusters');

const router = express.Router();

router.use(authRateLimiter);

// Company Portal Auth
router.post(
  '/company/register',
  [
    body('name').trim().notEmpty().withMessage('Company name is required'),
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('address').trim().notEmpty().withMessage('Address is required'),
    body('phone').trim().notEmpty().withMessage('Phone is required'),
    body('gstNumber').trim().notEmpty().withMessage('GST / registration number is required'),
    body('preferredLanguage').optional().isIn(['en', 'ta']),
    validateRequest,
  ],
  authController.registerCompany
);

router.post(
  '/company/login',
  [
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required'),
    validateRequest,
  ],
  authController.loginCompany
);

// User Portal (Cluster Artisan Units) Auth
router.post(
  '/user/login',
  [
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required'),
    body('clusterId').optional().isIn(CLUSTER_IDS).withMessage('Invalid clusterId'),
    validateRequest,
  ],
  authController.loginClusterUser
);

// Customer Portal Auth
router.post(
  '/customer/register',
  [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').isEmail().withMessage('Valid email is required'),
    body('phone').trim().notEmpty().withMessage('Phone is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('preferredLanguage').optional().isIn(['en', 'ta']),
    validateRequest,
  ],
  authController.registerCustomer
);

router.post(
  '/customer/login',
  [
    body('email').isEmail().withMessage('Valid registered email is required'),
    body('password').notEmpty().withMessage('Password is required'),
    validateRequest,
  ],
  authController.loginCustomer
);

// Super Admin Auth
router.post(
  '/admin/login',
  [
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required'),
    validateRequest,
  ],
  authController.loginSuperAdmin
);

// Shared Profile, Logout & Language Preference
router.get('/me', authenticate, authController.getProfile);
router.post('/logout', authController.logout);
router.patch(
  '/language',
  authenticate,
  [body('preferredLanguage').isIn(['en', 'ta']), validateRequest],
  authController.updatePreferredLanguage
);

module.exports = router;
