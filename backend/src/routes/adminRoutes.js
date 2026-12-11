const express = require('express');
const adminController = require('../controllers/adminController');
const { authenticate, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate, authorizeRoles('super_admin'));

router.get('/overview', adminController.getAdminOverview);
router.get('/cluster-users', adminController.listAllClusterUsers);
router.get('/customers', adminController.listAllCustomers);
router.get('/clusters/:clusterId/snapshot', adminController.getClusterSnapshot);

module.exports = router;
