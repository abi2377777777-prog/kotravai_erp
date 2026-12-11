const express = require('express');
const { body } = require('express-validator');
const stockController = require('../controllers/stockController');
const attendanceController = require('../controllers/attendanceController');
const productionPaymentController = require('../controllers/productionPaymentController');
const qualityController = require('../controllers/qualityController');
const workflowController = require('../controllers/workflowController');
const customerOrderController = require('../controllers/customerOrderController');
const reportController = require('../controllers/reportController');
const aiController = require('../controllers/aiController');
const { authenticate, authorizeRoles, scopeByCluster } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validate');

const router = express.Router();

// Every ERP route requires cluster_user or super_admin and isolates queries by clusterId
router.use(authenticate, authorizeRoles('cluster_user', 'super_admin'), scopeByCluster({ requireCluster: true }));

// Cluster metadata & live aggregated dashboard
router.get('/config', stockController.getClusterMetadata);
router.get('/dashboard', stockController.getClusterDashboard);

// 1. Stock Management & Ledger
router.get('/stock', stockController.listClusterStock);
router.post(
  '/stock',
  [
    body('categoryKey').trim().notEmpty().withMessage('categoryKey is required'),
    body().custom((val) => {
      if (!val.name && !val.nameEn && !val.nameTa) {
        throw new Error('Item name is required');
      }
      return true;
    }),
    body('unitPrice').optional().isFloat({ min: 0 }),
    body('totalCost').optional().isFloat({ min: 0 }),
    body('quantity').optional({ nullable: true }).isFloat({ min: 0 }),
    body('loadCount').optional().isFloat({ min: 1 }),
    validateRequest,
  ],
  stockController.addOrUpdateStockItem
);
router.get('/ledger', stockController.listClusterLedger);

// 2. Employees & College-ERP Style Attendance (FN/AN + Day Lock)
router.get('/employees', attendanceController.listEmployees);
router.post(
  '/employees',
  [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('age').isInt({ min: 14, max: 100 }).withMessage('Valid age is required'),
    body('dob').isISO8601().withMessage('Valid DOB is required'),
    body('gender').isIn(['female', 'male', 'other']).withMessage('Valid gender is required'),
    body('address').trim().notEmpty().withMessage('Address is required'),
    body('phone').trim().notEmpty().withMessage('Phone is required'),
    body('dailyWage').optional().isFloat({ min: 0 }),
    validateRequest,
  ],
  attendanceController.createEmployee
);
router.patch('/employees/:id', attendanceController.updateEmployee);

router.get('/attendance/current-day', attendanceController.getCurrentAttendanceDay);
router.get('/attendance/monthly', attendanceController.getMonthlyAttendanceSummary);
router.get('/attendance', attendanceController.listAttendanceRecords);
router.post(
  '/attendance/day',
  [
    body('date').matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Date must be YYYY-MM-DD'),
    body('entries').isArray({ min: 1 }).withMessage('Attendance entries array is required'),
    body('entries.*.employeeId').isMongoId().withMessage('Valid employeeId is required'),
    validateRequest,
  ],
  attendanceController.submitAndLockDayAttendance
);

// 3. Production, Wages, Income & P&L
router.get('/production', productionPaymentController.listProductionEntries);
router.post(
  '/production',
  [
    body().custom((val) => {
      if (!val.productName && !val.productNameEn && !val.productNameTa) {
        throw new Error('Product name is required');
      }
      return true;
    }),
    body('quantityProduced').isFloat({ min: 0 }).withMessage('quantityProduced must be >= 0'),
    body('quantitySold').optional().isFloat({ min: 0 }),
    body('unitSellingPrice').optional().isFloat({ min: 0 }),
    validateRequest,
  ],
  productionPaymentController.createProductionEntry
);

router.get('/wages/calculate', productionPaymentController.calculateArtisanWages);
router.get('/wages/history', productionPaymentController.listWageHistory);
router.post(
  '/wages/pay',
  [
    body('employeeId').isMongoId().withMessage('Valid employeeId is required'),
    body('amount').isFloat({ gt: 0 }).withMessage('Amount must be > 0'),
    validateRequest,
  ],
  productionPaymentController.payArtisanWage
);

router.get('/income', productionPaymentController.listIncomeEntries);
router.post(
  '/income',
  [
    body().custom((val) => {
      if (!val.source && !val.sourceEn && !val.sourceTa) {
        throw new Error('Income source is required');
      }
      return true;
    }),
    body('amount').isFloat({ gt: 0 }).withMessage('Amount must be > 0'),
    validateRequest,
  ],
  productionPaymentController.addIncomeEntry
);

router.get('/finance/pnl', productionPaymentController.getProfitLossSummary);

// 4. Quality Monitoring
router.get('/quality/stats', qualityController.getQualityDefectStats);
router.get('/quality', qualityController.listQualityChecks);
router.post(
  '/quality',
  [
    body('batchCode').trim().notEmpty().withMessage('batchCode is required'),
    body().custom((val) => {
      if (!val.productName && !val.productNameEn && !val.productNameTa) {
        throw new Error('Product name is required');
      }
      return true;
    }),
    body('inspectorName').trim().notEmpty().withMessage('inspectorName is required'),
    body('totalChecked').isInt({ min: 1 }).withMessage('totalChecked must be >= 1'),
    body('passedCount').isInt({ min: 0 }).withMessage('passedCount must be >= 0'),
    body('status').isIn(['pass', 'fail']).withMessage('status must be pass or fail'),
    body('grade').isIn(['A', 'B', 'C', 'reject']).withMessage('Invalid grade'),
    validateRequest,
  ],
  qualityController.createQualityCheck
);

// 5. Production Planning, Workflow & Incoming Customer Orders for Cluster
router.get('/orders', customerOrderController.listOrders);
router.patch(
  '/orders/:id/respond',
  [
    body('action').isIn(['accept', 'reject']).withMessage('action must be accept or reject'),
    body('rejectionReason').optional().trim(),
    validateRequest,
  ],
  customerOrderController.respondToOrder
);
router.patch(
  '/orders/:id/status',
  [
    body('status').isIn(['in_production', 'ready', 'out_for_delivery', 'delivered']).withMessage('Invalid order status'),
    body('note').optional().trim(),
    validateRequest,
  ],
  customerOrderController.updateOrderStatus
);

router.get('/workflow', workflowController.listWorkflowAssignments);
router.post(
  '/workflow',
  [
    body().custom((val) => {
      if (!val.title && !val.titleEn && !val.titleTa) {
        throw new Error('Work title is required');
      }
      return true;
    }),
    body('targetQuantity').isInt({ min: 1 }).withMessage('targetQuantity must be >= 1'),
    validateRequest,
  ],
  workflowController.createWorkflowAssignment
);
router.patch('/workflow/:id/stage', workflowController.updateWorkflowStage);

// 6. Reports (JSON / CSV / PDF)
router.get('/reports/stock', reportController.getStockReport);
router.get('/reports/production', reportController.getProductionReport);
router.get('/reports/payment', reportController.getPaymentReport);

// 7. AI Decision Making (FastAPI Bridge)
router.post('/ai/profit-loss-analysis', aiController.analyzeProfitLoss);
router.post(
  '/ai/cost-per-unit-prediction',
  [body('plannedQuantity').isFloat({ gt: 0 }).withMessage('plannedQuantity must be > 0'), validateRequest],
  aiController.predictCostPerUnit
);
router.post('/ai/production-suggestions', aiController.getProductionSuggestions);

module.exports = router;
