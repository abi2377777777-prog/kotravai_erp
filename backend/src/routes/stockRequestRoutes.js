const express = require('express');
const { body } = require('express-validator');
const stockRequestController = require('../controllers/stockRequestController');
const { authenticate, authorizeRoles, scopeByCluster } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validate');

const router = express.Router();

router.use(authenticate);

// Cluster User submits raw material request to Company
router.post(
  '/',
  authorizeRoles('cluster_user', 'super_admin'),
  scopeByCluster({ requireCluster: true }),
  [
    body('companyId').isMongoId().withMessage('Valid companyId is required'),
    body('items').isArray({ min: 1 }).withMessage('At least one item is required'),
    body('items.*').custom((item) => {
      if (!item.companyProductId && !item.materialName && !item.materialNameEn && !item.materialNameTa) {
        throw new Error('Each item requires companyProductId or material name');
      }
      if (!(item.quantity > 0 || item.requestedQuantity > 0)) {
        throw new Error('Each item requires quantity > 0');
      }
      return true;
    }),
    validateRequest,
  ],
  stockRequestController.createStockRequest
);

router.get(
  '/',
  authorizeRoles('cluster_user', 'company', 'super_admin'),
  stockRequestController.listStockRequests
);
router.get(
  '/:id',
  authorizeRoles('cluster_user', 'company', 'super_admin'),
  stockRequestController.getStockRequestById
);

router.patch(
  '/:id/respond',
  authorizeRoles('company', 'super_admin'),
  [
    body('action').isIn(['accept', 'reject']).withMessage('action must be accept or reject'),
    body('rejectionReason').optional().trim(),
    body('items').optional().isArray(),
    body('items.*.allowedQuantity').optional().isFloat({ min: 0 }),
    validateRequest,
  ],
  stockRequestController.respondToStockRequest
);

module.exports = router;
