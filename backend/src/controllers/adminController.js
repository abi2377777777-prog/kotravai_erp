const Company = require('../models/Company');
const CompanyProduct = require('../models/CompanyProduct');
const UserAccount = require('../models/UserAccount');
const Customer = require('../models/Customer');
const StockRequest = require('../models/StockRequest');
const CustomerOrder = require('../models/CustomerOrder');
const StockItem = require('../models/StockItem');
const ProductionEntry = require('../models/ProductionEntry');
const PaymentIncome = require('../models/PaymentIncome');
const QualityCheck = require('../models/QualityCheck');
const { CLUSTERS } = require('../config/clusters');
const { asyncHandler } = require('../utils/errors');
const { sendSuccess } = require('../utils/i18n');

const getAdminOverview = asyncHandler(async (req, res) => {
  const [
    companiesCount,
    productsCount,
    clustersCount,
    customersCount,
    stockRequestsByStatus,
    ordersByStatus,
    productionAgg,
    financeAgg,
    qualityAgg,
  ] = await Promise.all([
    Company.countDocuments({ isActive: true }),
    CompanyProduct.countDocuments({ isActive: true }),
    UserAccount.countDocuments({ role: 'cluster_user', isActive: true }),
    Customer.countDocuments({ isActive: true }),
    StockRequest.aggregate([{ $group: { _id: '$status', count: { $sum: 1 }, amount: { $sum: '$totalAmount' } } }]),
    CustomerOrder.aggregate([{ $group: { _id: '$status', count: { $sum: 1 }, amount: { $sum: '$finalTotal' } } }]),
    ProductionEntry.aggregate([
      {
        $group: {
          _id: '$clusterId',
          totalProduced: { $sum: '$quantityProduced' },
          totalSold: { $sum: '$quantitySold' },
          totalRevenue: { $sum: '$totalRevenue' },
        },
      },
    ]),
    PaymentIncome.aggregate([
      {
        $group: {
          _id: { clusterId: '$clusterId', entryKind: '$entryKind' },
          total: { $sum: '$amount' },
        },
      },
    ]),
    QualityCheck.aggregate([
      {
        $group: {
          _id: '$clusterId',
          checks: { $sum: 1 },
          totalChecked: { $sum: '$totalChecked' },
          totalDefects: { $sum: '$defectCount' },
        },
      },
    ]),
  ]);

  return sendSuccess(res, req, {
    messageCode: 'PROFILE_FETCHED',
    data: {
      counts: {
        companies: companiesCount,
        companyProducts: productsCount,
        clusterUnits: clustersCount,
        customers: customersCount,
      },
      clusters: Object.values(CLUSTERS).map((c) => ({ id: c.id, nameEn: c.nameEn, nameTa: c.nameTa })),
      stockRequestsByStatus,
      ordersByStatus,
      productionByCluster: productionAgg,
      financeByCluster: financeAgg,
      qualityByCluster: qualityAgg,
    },
  });
});

const listAllClusterUsers = asyncHandler(async (req, res) => {
  const users = await UserAccount.find({ role: 'cluster_user' }).sort({ clusterId: 1 }).lean();
  return sendSuccess(res, req, { messageCode: 'PROFILE_FETCHED', data: users });
});

const listAllCustomers = asyncHandler(async (req, res) => {
  const customers = await Customer.find({}).sort({ createdAt: -1 }).lean();
  return sendSuccess(res, req, { messageCode: 'PROFILE_FETCHED', data: customers });
});

const getClusterSnapshot = asyncHandler(async (req, res) => {
  const clusterId = req.params.clusterId;
  const [stockItems, production, payments, quality] = await Promise.all([
    StockItem.find({ clusterId }).lean(),
    ProductionEntry.find({ clusterId }).sort({ productionDate: -1 }).limit(50).lean(),
    PaymentIncome.find({ clusterId }).sort({ entryDate: -1 }).limit(50).lean(),
    QualityCheck.find({ clusterId }).sort({ checkedAt: -1 }).limit(50).lean(),
  ]);

  return sendSuccess(res, req, {
    messageCode: 'PROFILE_FETCHED',
    data: { clusterId, stockItems, production, payments, quality },
  });
});

module.exports = {
  getAdminOverview,
  listAllClusterUsers,
  listAllCustomers,
  getClusterSnapshot,
};
