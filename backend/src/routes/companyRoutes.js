const express = require('express');
const { body } = require('express-validator');
const companyController = require('../controllers/companyController');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validate');

const router = express.Router();

// Public / Customer / User discovery of companies & their products
router.get('/companies', companyController.listCompanies);
router.get('/companies/:id', companyController.getCompanyProfileWithProducts);

// Company Portal: profile, dashboard & products management
router.get('/company/profile', authenticate, authorizeRoles('company'), companyController.getOwnCompanyProfile);
router.get('/company/dashboard', authenticate, authorizeRoles('company'), companyController.getCompanyDashboard);
router.patch(
  '/company/profile',
  authenticate,
  authorizeRoles('company'),
  [
    body('preferredLanguage').optional().isIn(['en', 'ta']),
    validateRequest,
  ],
  companyController.updateOwnCompanyProfile
);

router.get(
  '/company/products',
  authenticate,
  authorizeRoles('company', 'super_admin'),
  companyController.listOwnCompanyProducts
);
router.post(
  '/company/products',
  authenticate,
  authorizeRoles('company', 'super_admin'),
  [
    body().custom((val) => {
      if (!val.name && !val.nameEn && !val.nameTa) {
        throw new Error('Product name is required');
      }
      return true;
    }),
    body('category').trim().notEmpty().withMessage('Category is required'),
    body('unit').optional().trim().notEmpty(),
    body('price').isFloat({ min: 0 }).withMessage('Price must be >= 0'),
    body('stockQuantity').isFloat({ min: 0 }).withMessage('Stock quantity must be >= 0'),
    body('isRawMaterial').optional().isBoolean(),
    validateRequest,
  ],
  companyController.createCompanyProduct
);
router.patch(
  '/company/products/:productId',
  authenticate,
  authorizeRoles('company', 'super_admin'),
  [
    body('price').optional().isFloat({ min: 0 }),
    body('stockQuantity').optional().isFloat({ min: 0 }),
    validateRequest,
  ],
  companyController.updateCompanyProduct
);
router.delete(
  '/company/products/:productId',
  authenticate,
  authorizeRoles('company', 'super_admin'),
  companyController.deleteCompanyProduct
);

module.exports = router;
