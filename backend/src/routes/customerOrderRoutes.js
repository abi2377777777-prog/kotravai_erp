const express = require('express');
const { body } = require('express-validator');
const customerOrderController = require('../controllers/customerOrderController');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validate');

const router = express.Router();

// Public / Customer product catalog browsing & reverse geocoding
router.get('/customer/catalog', customerOrderController.listCatalog);
router.get('/customer/reverse-geocode', customerOrderController.reverseGeocodeLocation);

// Customer profile & password management
router.get(
  '/customer/profile',
  authenticate,
  authorizeRoles('customer', 'super_admin'),
  customerOrderController.getCustomerProfile
);
router.patch(
  '/customer/profile',
  authenticate,
  authorizeRoles('customer', 'super_admin'),
  [
    body('name').optional().trim().notEmpty(),
    body('email').optional().isEmail(),
    body('phone').optional().trim().notEmpty(),
    body('address').optional().trim(),
    body('preferredLanguage').optional().isIn(['en', 'ta']),
    validateRequest,
  ],
  customerOrderController.updateCustomerProfile
);
router.patch(
  '/customer/password',
  authenticate,
  authorizeRoles('customer', 'super_admin'),
  [
    body('currentPassword').notEmpty().withMessage('Current password is required'),
    body('newPassword').isLength({ min: 6 }).withMessage('New password must be at least 6 characters'),
    validateRequest,
  ],
  customerOrderController.changeCustomerPassword
);

// Customer order flow
router.post(
  '/customer/orders/estimate',
  authenticate,
  authorizeRoles('customer', 'super_admin'),
  [
    body('companyId').isMongoId().withMessage('Valid companyId is required'),
    body('items').isArray({ min: 1 }).withMessage('At least one product item is required'),
    body('items.*.productId').isMongoId().withMessage('Valid productId is required'),
    body('items.*.quantity').isInt({ min: 1 }).withMessage('Quantity must be >= 1'),
    validateRequest,
  ],
  customerOrderController.estimateOrder
);

router.post(
  '/customer/orders',
  authenticate,
  authorizeRoles('customer', 'super_admin'),
  [
    body('companyId').isMongoId().withMessage('Valid companyId is required'),
    body('items').isArray({ min: 1 }).withMessage('At least one product item is required'),
    body('items.*.productId').isMongoId().withMessage('Valid productId is required'),
    body('items.*.quantity').isInt({ min: 1 }).withMessage('Quantity must be >= 1'),
    body('shippingAddress').optional().trim(),
    validateRequest,
  ],
  customerOrderController.placeOrder
);

router.get(
  '/customer/orders',
  authenticate,
  authorizeRoles('customer', 'super_admin'),
  customerOrderController.listOrders
);
router.get(
  '/customer/orders/:id',
  authenticate,
  authorizeRoles('customer', 'super_admin'),
  customerOrderController.getOrderById
);

// Company order management
router.get(
  '/company/orders',
  authenticate,
  authorizeRoles('company', 'super_admin'),
  customerOrderController.listOrders
);
router.get(
  '/company/orders/:id',
  authenticate,
  authorizeRoles('company', 'super_admin'),
  customerOrderController.getOrderById
);
router.patch(
  '/company/orders/:id/respond',
  authenticate,
  authorizeRoles('company', 'super_admin'),
  [
    body('action').isIn(['accept', 'reject']).withMessage('action must be accept or reject'),
    body('rejectionReason').optional().trim(),
    validateRequest,
  ],
  customerOrderController.respondToOrder
);
router.patch(
  '/company/orders/:id/status',
  authenticate,
  authorizeRoles('company', 'super_admin'),
  [
    body('status').isIn(['in_production', 'ready', 'out_for_delivery', 'delivered']).withMessage('Invalid order status'),
    body('note').optional().trim(),
    validateRequest,
  ],
  customerOrderController.updateOrderStatus
);

module.exports = router;
