const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const request = require('supertest');
const { MongoMemoryReplSet } = require('mongodb-memory-server');

const { connectDB, disconnectDB } = require('../src/config/db');
const { createApp } = require('../src/app');
const { initSocket } = require('../src/sockets/socketService');
const { ensureSuperAdmin, migrateLegacyCustomers } = require('../src/server');
const UserAccount = require('../src/models/UserAccount');
const Customer = require('../src/models/Customer');
const CustomerOrder = require('../src/models/CustomerOrder');
const LedgerEntry = require('../src/models/LedgerEntry');
const StockItem = require('../src/models/StockItem');

let replSet;
let app;
let httpServer;
let companyToken;
let companyId;
let rawProductId;
let finishedProductId;
let potteryToken;
let weavingToken;
let customerCookie;
let adminToken;
let createdRequestId;
let createdOrderId;
let employeeId;

describe('Kottravai ERP End-to-End Backend Suite', () => {
  before(async () => {
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await connectDB(replSet.getUri());
    await ensureSuperAdmin();

    // Seed two cluster users for isolation testing
    const hash = await UserAccount.hashPassword('Cluster@123');
    await UserAccount.create([
      {
        role: 'cluster_user',
        clusterId: 'pottery',
        unitName: 'Pottery Unit',
        unitNameTa: 'மண்பாண்ட அலகு',
        email: 'pottery@test.ai',
        passwordHash: hash,
        preferredLanguage: 'ta',
      },
      {
        role: 'cluster_user',
        clusterId: 'weaving',
        unitName: 'Weaving Unit',
        unitNameTa: 'நெசவு அலகு',
        email: 'weaving@test.ai',
        passwordHash: hash,
        preferredLanguage: 'en',
      },
    ]);

    app = createApp();
    httpServer = http.createServer(app);
    initSocket(httpServer);
  });

  after(async () => {
    await disconnectDB();
    if (replSet) await replSet.stop();
  });

  it('1. Registers and logs in Company, Cluster Users, Customer (CUS-0001), and Super Admin', async () => {
    // Company registration with Tamil Accept-Language
    const compReg = await request(app)
      .post('/api/auth/company/register')
      .set('Accept-Language', 'ta')
      .send({
        name: 'Thanjavur Clay Co',
        email: 'thanjavur@clay.in',
        password: 'Password@123',
        address: 'Thanjavur',
        phone: '9876543210',
        gstNumber: '33AAACT1234A1Z5',
        description: 'Terracotta materials',
      });

    assert.equal(compReg.status, 201);
    assert.equal(compReg.body.language, 'ta');
    assert.equal(compReg.body.messageCode, 'COMPANY_REGISTERED');
    assert.ok(compReg.body.messages.en && compReg.body.messages.ta);
    assert.equal(compReg.body.data.company.companyCode, 'KOT-C-0001');
    companyToken = compReg.body.data.token;
    companyId = compReg.body.data.company.id;

    // Cluster logins
    const potLogin = await request(app)
      .post('/api/auth/user/login')
      .send({ email: 'pottery@test.ai', password: 'Cluster@123', clusterId: 'pottery' });
    assert.equal(potLogin.status, 200);
    potteryToken = potLogin.body.data.token;

    const weavLogin = await request(app)
      .post('/api/auth/user/login')
      .send({ email: 'weaving@test.ai', password: 'Cluster@123', clusterId: 'weaving' });
    assert.equal(weavLogin.status, 200);
    weavingToken = weavLogin.body.data.token;

    // Customer register + login with Email & HttpOnly cookie (no Customer ID)
    const custReg = await request(app)
      .post('/api/auth/customer/register')
      .send({
        name: 'Kalaivani',
        email: 'kalaivani@example.com',
        phone: '9876500001',
        password: 'Password@123',
        address: 'Pollachi, Tamil Nadu',
      });
    assert.equal(custReg.status, 201);
    assert.equal(custReg.body.data.customer.customerCode, undefined);
    assert.equal(custReg.body.data.customer.email, 'kalaivani@example.com');

    const custLogin = await request(app)
      .post('/api/auth/customer/login')
      .send({ email: 'kalaivani@example.com', password: 'Password@123' });
    assert.equal(custLogin.status, 200);
    customerCookie = custLogin.headers['set-cookie'];
    assert.ok(customerCookie && customerCookie.some((c) => c.startsWith('kottravai_token=') && c.includes('HttpOnly')));

    // Super Admin login
    const adminLogin = await request(app)
      .post('/api/auth/admin/login')
      .send({ email: 'admin@kottravai.ai', password: 'KottravaiAdmin@2026' });
    assert.equal(adminLogin.status, 200);
    adminToken = adminLogin.body.data.token;
  });

  it('2. Company adds raw material & finished products and exposes profile', async () => {
    const rawRes = await request(app)
      .post('/api/company/products')
      .set('Authorization', `Bearer ${companyToken}`)
      .send({
        nameEn: 'River Clay',
        nameTa: 'நதி களிமண்',
        category: 'clay',
        unit: 'kg',
        price: 30,
        stockQuantity: 500,
        isRawMaterial: true,
      });
    assert.equal(rawRes.status, 201);
    rawProductId = rawRes.body.data._id;

    const finRes = await request(app)
      .post('/api/company/products')
      .set('Authorization', `Bearer ${companyToken}`)
      .send({
        nameEn: 'Terracotta Pot',
        nameTa: 'மண் பானை',
        category: 'pottery',
        unit: 'piece',
        price: 250,
        stockQuantity: 40,
        isRawMaterial: false,
      });
    assert.equal(finRes.status, 201);
    finishedProductId = finRes.body.data._id;

    const profile = await request(app).get(`/api/companies/${companyId}`);
    assert.equal(profile.status, 200);
    assert.equal(profile.body.data.products.length, 2);
  });

  it('3. Core Flow 1: User requests raw material -> Company partially accepts in ONE MongoDB transaction', async () => {
    const reqRes = await request(app)
      .post('/api/stock-requests')
      .set('Authorization', `Bearer ${potteryToken}`)
      .send({
        companyId,
        items: [
          {
            companyProductId: rawProductId,
            targetCategoryKey: 'clay',
            quantity: 100,
            unit: 'kg',
          },
        ],
        notes: 'Need clay for Pongal batch',
      });
    assert.equal(reqRes.status, 201);
    assert.equal(reqRes.body.data.status, 'pending');
    createdRequestId = reqRes.body.data._id;
    const itemId = reqRes.body.data.items[0]._id;

    // Company accepts with adjusted allowedQuantity = 60
    const respondRes = await request(app)
      .patch(`/api/stock-requests/${createdRequestId}/respond`)
      .set('Authorization', `Bearer ${companyToken}`)
      .send({
        action: 'accept',
        items: [{ itemId, allowedQuantity: 60 }],
      });
    assert.equal(respondRes.status, 200);
    assert.equal(respondRes.body.data.status, 'partially_accepted');
    assert.equal(respondRes.body.data.paymentStatus, 'skipped');
    assert.equal(respondRes.body.data.totalAmount, 60 * 30);

    // Verify company stock reduced (500 -> 440)
    const compProds = await request(app)
      .get('/api/company/products')
      .set('Authorization', `Bearer ${companyToken}`);
    const clayProd = compProds.body.data.find((p) => p._id === rawProductId);
    assert.equal(clayProd.stockQuantity, 440);

    // Verify cluster StockItem & LedgerEntry created automatically
    const clusterStock = await StockItem.findOne({ clusterId: 'pottery', nameEn: 'River Clay' });
    assert.ok(clusterStock);
    assert.equal(clusterStock.quantity, 60);
    assert.equal(clusterStock.unitPrice, 30);

    const ledger = await LedgerEntry.findOne({ clusterId: 'pottery', stockRequestId: createdRequestId });
    assert.ok(ledger);
    assert.equal(ledger.amount, 1800);
    assert.equal(ledger.paymentStatus, 'skipped');

    // Verify Weaving cluster CANNOT see Pottery's stock or requests
    const weavingReqs = await request(app)
      .get('/api/stock-requests')
      .set('Authorization', `Bearer ${weavingToken}`);
    assert.equal(weavingReqs.body.data.length, 0);
  });

  it('4. Core Flow 2: Customer estimates, places order, Company accepts (deducts stock) & tracks status', async () => {
    const estRes = await request(app)
      .post('/api/customer/orders/estimate')
      .set('Cookie', customerCookie)
      .send({
        companyId,
        items: [{ productId: finishedProductId, quantity: 3 }],
      });
    assert.equal(estRes.status, 200);
    assert.equal(estRes.body.data.estimatedTotal, 750);

    const placeRes = await request(app)
      .post('/api/customer/orders')
      .set('Cookie', customerCookie)
      .send({
        companyId,
        items: [{ productId: finishedProductId, quantity: 3 }],
        shippingAddress: 'Madurai Main Road',
      });
    assert.equal(placeRes.status, 201);
    assert.equal(placeRes.body.data.status, 'placed');
    assert.equal(placeRes.body.data.paymentStatus, 'skipped');
    createdOrderId = placeRes.body.data._id;

    // Company accepts order -> stock drops from 40 to 37
    const accRes = await request(app)
      .patch(`/api/company/orders/${createdOrderId}/respond`)
      .set('Authorization', `Bearer ${companyToken}`)
      .send({ action: 'accept' });
    assert.equal(accRes.status, 200);
    assert.equal(accRes.body.data.status, 'accepted');

    const compProds = await request(app)
      .get('/api/company/products')
      .set('Authorization', `Bearer ${companyToken}`);
    const potProd = compProds.body.data.find((p) => p._id === finishedProductId);
    assert.equal(potProd.stockQuantity, 37);

    // Company updates status: in_production -> ready -> delivered
    for (const st of ['in_production', 'ready', 'delivered']) {
      const stRes = await request(app)
        .patch(`/api/company/orders/${createdOrderId}/status`)
        .set('Authorization', `Bearer ${companyToken}`)
        .send({ status: st });
      assert.equal(stRes.status, 200);
      assert.equal(stRes.body.data.status, st);
    }
  });

  it('5. ERP Modules: Load resources, College-ERP day-locked attendance, Production, Wages, Quality, Reports', async () => {
    // Add Firing load resource (quantity excluded)
    const loadRes = await request(app)
      .post('/api/erp/stock')
      .set('Authorization', `Bearer ${potteryToken}`)
      .send({
        categoryKey: 'firing_resources',
        nameEn: 'Kiln Wood Load',
        nameTa: 'சூளை விறகு சுமை',
        loadCount: 1,
        totalCost: 1200,
      });
    assert.equal(loadRes.status, 201);
    assert.equal(loadRes.body.data.isLoadResource, true);
    assert.equal(loadRes.body.data.quantity, null);

    // Employee + Attendance day lock
    const empRes = await request(app)
      .post('/api/erp/employees')
      .set('Authorization', `Bearer ${potteryToken}`)
      .send({
        name: 'Muthu Artisan',
        age: 32,
        dob: '1994-03-15',
        gender: 'male',
        address: 'Manamadurai',
        phone: '9876543219',
        dailyWage: 500,
        pieceRateBonus: 10,
      });
    assert.equal(empRes.status, 201);
    employeeId = empRes.body.data._id;

    const attRes = await request(app)
      .post('/api/erp/attendance/day')
      .set('Authorization', `Bearer ${potteryToken}`)
      .send({
        date: '2026-12-03',
        entries: [{ employeeId, fnPresent: true, anPresent: true, workDone: '20 pots', workUnits: 20 }],
      });
    assert.equal(attRes.status, 201);
    assert.equal(attRes.body.data.nextDate, '2026-12-04');

    // Re-submitting same locked date must fail with 409
    const relockRes = await request(app)
      .post('/api/erp/attendance/day')
      .set('Authorization', `Bearer ${potteryToken}`)
      .send({
        date: '2026-12-03',
        entries: [{ employeeId, fnPresent: true, anPresent: false }],
      });
    assert.equal(relockRes.status, 409);
    assert.equal(relockRes.body.messageCode, 'ATTENDANCE_DAY_LOCKED');

    // Wage calculation + payout + income + P&L
    const wageCalc = await request(app)
      .get('/api/erp/wages/calculate')
      .set('Authorization', `Bearer ${potteryToken}`);
    assert.equal(wageCalc.status, 200);
    assert.equal(wageCalc.body.data[0].earnedWage, 700); // 500 + 20*10

    const payRes = await request(app)
      .post('/api/erp/wages/pay')
      .set('Authorization', `Bearer ${potteryToken}`)
      .send({ employeeId, amount: 700 });
    assert.equal(payRes.status, 201);

    const incRes = await request(app)
      .post('/api/erp/income')
      .set('Authorization', `Bearer ${potteryToken}`)
      .send({ sourceEn: 'Village Fair Sale', amount: 6000 });
    assert.equal(incRes.status, 201);
    assert.equal(incRes.body.data.runningTotal, 6000);

    const pnlRes = await request(app)
      .get('/api/erp/finance/pnl')
      .set('Authorization', `Bearer ${potteryToken}`);
    assert.equal(pnlRes.status, 200);
    assert.equal(pnlRes.body.data.totalRevenue, 6000);
    assert.equal(pnlRes.body.data.expenses.totalExpenses, 1800 + 1200 + 700);
    assert.equal(pnlRes.body.data.netProfitLoss, 2300);

    // Quality check & defect stats
    const qcRes = await request(app)
      .post('/api/erp/quality')
      .set('Authorization', `Bearer ${potteryToken}`)
      .send({
        batchCode: 'BATCH-01',
        productNameEn: 'Clay Pot',
        productNameTa: 'மண் பானை',
        inspectorName: 'Lakshmi',
        totalChecked: 50,
        passedCount: 48,
        status: 'pass',
        grade: 'A',
        defects: ['minor_scratch'],
      });
    assert.equal(qcRes.status, 201);
    assert.equal(qcRes.body.data.defectRatePercent, 4);

    // CSV and PDF report exports
    const csvRes = await request(app)
      .get('/api/erp/reports/stock?format=csv')
      .set('Authorization', `Bearer ${potteryToken}`);
    assert.equal(csvRes.status, 200);
    assert.match(csvRes.headers['content-type'], /text\/csv/);

    const pdfRes = await request(app)
      .get('/api/erp/reports/payment?format=pdf')
      .set('Authorization', `Bearer ${potteryToken}`);
    assert.equal(pdfRes.status, 200);
    assert.match(pdfRes.headers['content-type'], /application\/pdf/);

    // Super Admin overview
    const adminRes = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminRes.status, 200);
    assert.equal(adminRes.body.data.counts.companies, 1);
  });

  it('6. Foods cluster batch/expiry enforcement, workflow stages, and notifications', async () => {
    // Super Admin targeting foods cluster without batchNumber/dates must fail 400
    const missingBatch = await request(app)
      .post('/api/erp/stock?clusterId=foods')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        categoryKey: 'raw_ingredients',
        nameEn: 'Millet Flour',
        nameTa: 'தினை மாவு',
        quantity: 25,
        unitPrice: 80,
      });
    assert.equal(missingBatch.status, 400);

    const validFoodStock = await request(app)
      .post('/api/erp/stock?clusterId=foods')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        categoryKey: 'raw_ingredients',
        nameEn: 'Millet Flour',
        nameTa: 'தினை மாவு',
        quantity: 25,
        unitPrice: 80,
        batchNumber: 'FD-01',
        manufactureDate: '2026-12-01',
        expiryDate: '2027-06-01',
      });
    assert.equal(validFoodStock.status, 201);
    assert.equal(validFoodStock.body.data.batchNumber, 'FD-01');

    // Workflow creation & stage transition for pottery
    const wfCreate = await request(app)
      .post('/api/erp/workflow')
      .set('Authorization', `Bearer ${potteryToken}`)
      .send({
        titleEn: 'Festival Pots',
        titleTa: 'திருவிழா பானைகள்',
        targetQuantity: 50,
        assignedArtisans: [employeeId],
      });
    assert.equal(wfCreate.status, 201);
    const wfId = wfCreate.body.data._id;

    const wfStage = await request(app)
      .patch(`/api/erp/workflow/${wfId}/stage`)
      .set('Authorization', `Bearer ${potteryToken}`)
      .send({ stageKey: 'kiln_firing', status: 'in_progress' });
    assert.equal(wfStage.status, 200);
    assert.equal(wfStage.body.data.currentStageKey, 'kiln_firing');

    // Notifications list & mark read for pottery user
    const notifList = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${potteryToken}`);
    assert.equal(notifList.status, 200);
    assert.ok(notifList.body.data.notifications.length >= 1);

    const notifId = notifList.body.data.notifications[0]._id;
    const markRead = await request(app)
      .patch(`/api/notifications/${notifId}/read`)
      .set('Authorization', `Bearer ${potteryToken}`);
    assert.equal(markRead.status, 200);
    assert.equal(markRead.body.data.isRead, true);
  });

  it('7. Customer->Weaving Cluster Order Workflow, Single-Language Auto-Translation, and Idempotent Acceptance', async () => {
    // a) Single-language English product -> auto-translates Tamil
    const sareeProd = await request(app)
      .post('/api/company/products')
      .set('Authorization', `Bearer ${companyToken}`)
      .set('Accept-Language', 'en')
      .send({
        nameEn: 'Cotton Saree',
        category: 'weaving',
        clusterId: 'weaving',
        unit: 'piece',
        price: 1200,
        stockQuantity: 25,
        isRawMaterial: false,
      });
    assert.equal(sareeProd.status, 201);
    assert.equal(sareeProd.body.data.nameEn, 'Cotton Saree');
    assert.equal(sareeProd.body.data.nameTa, 'பருத்திப் புடவை');
    const sareeId = sareeProd.body.data._id;

    // b) Single-language Tamil stock entry -> auto-translates English
    const tamilPot = await request(app)
      .post('/api/erp/stock')
      .set('Authorization', `Bearer ${potteryToken}`)
      .set('Accept-Language', 'ta')
      .send({
        categoryKey: 'clay',
        nameTa: 'மண் பானை',
        quantity: 10,
        unitPrice: 50,
      });
    assert.equal(tamilPot.status, 201);
    assert.equal(tamilPot.body.data.nameTa, 'மண் பானை');
    assert.equal(tamilPot.body.data.nameEn, 'Clay Pot');

    // c) Customer places order for Weaving product -> routed to 'weaving' cluster as 'placed'
    const placeWeave = await request(app)
      .post('/api/customer/orders')
      .set('Cookie', customerCookie)
      .send({
        companyId,
        items: [{ productId: sareeId, quantity: 2 }],
        shippingAddress: 'Coimbatore',
      });
    assert.equal(placeWeave.status, 201);
    assert.equal(placeWeave.body.data.status, 'placed');
    assert.equal(placeWeave.body.data.clusterId, 'weaving');
    const weaveOrderId = placeWeave.body.data._id;

    // d) Order appears in Weaving User Portal (NOT Pottery)
    const weaveOrders = await request(app)
      .get('/api/erp/orders')
      .set('Authorization', `Bearer ${weavingToken}`);
    assert.ok(weaveOrders.body.data.some((o) => o._id === weaveOrderId));

    const potteryOrders = await request(app)
      .get('/api/erp/orders')
      .set('Authorization', `Bearer ${potteryToken}`);
    assert.ok(!potteryOrders.body.data.some((o) => o._id === weaveOrderId));

    // e) Weaver accepts order -> Customer receives notification
    const weaveAccept = await request(app)
      .patch(`/api/erp/orders/${weaveOrderId}/respond`)
      .set('Authorization', `Bearer ${weavingToken}`)
      .send({ action: 'accept' });
    assert.equal(weaveAccept.status, 200);
    assert.equal(weaveAccept.body.data.status, 'accepted');

    // f) Weaver updates status through full timeline to 'delivered'
    for (const st of ['in_production', 'ready', 'out_for_delivery', 'delivered']) {
      const adv = await request(app)
        .patch(`/api/erp/orders/${weaveOrderId}/status`)
        .set('Authorization', `Bearer ${weavingToken}`)
        .send({ status: st });
      assert.equal(adv.status, 200);
      assert.equal(adv.body.data.status, st);
    }

    const custTrack = await request(app)
      .get(`/api/customer/orders/${weaveOrderId}`)
      .set('Cookie', customerCookie);
    assert.equal(custTrack.status, 200);
    assert.equal(custTrack.body.data.status, 'delivered');
    assert.equal(custTrack.body.data.productionProgress, 100);
    assert.equal(custTrack.body.data.statusHistory.length, 6);

    const custNotifs = await request(app)
      .get('/api/notifications')
      .set('Cookie', customerCookie);
    assert.ok(custNotifs.body.data.notifications.length >= 4);

    // g) Duplicate acceptance of already processed StockRequest must fail 409 without duplicating ledger
    const dupAccept = await request(app)
      .patch(`/api/stock-requests/${createdRequestId}/respond`)
      .set('Authorization', `Bearer ${companyToken}`)
      .send({ action: 'accept' });
    assert.equal(dupAccept.status, 409);
    const ledgerCount = await LedgerEntry.countDocuments({ stockRequestId: createdRequestId });
    assert.equal(ledgerCount, 1);
  });

  it('8. Customer Email Login (Abi), HttpOnly Refresh Persistence, Profile/Address Edit, & Legacy Migration', async () => {
    // Test 1 & 2: Register Abi from Pollachi, logout, login by email only
    const abiReg = await request(app)
      .post('/api/auth/customer/register')
      .send({
        name: 'Abi',
        email: 'abi@pollachi.in',
        phone: '9876540001',
        password: 'AbiPassword@1',
        address: '14, Udumalai Road, Pollachi, Tamil Nadu',
      });
    assert.equal(abiReg.status, 201);
    assert.equal(abiReg.body.data.customer.customerCode, undefined);
    const abiId = abiReg.body.data.customer.id;

    const logoutRes = await request(app).post('/api/auth/logout');
    assert.equal(logoutRes.status, 200);

    const abiLogin = await request(app)
      .post('/api/auth/customer/login')
      .send({ email: 'abi@pollachi.in', password: 'AbiPassword@1' });
    assert.equal(abiLogin.status, 200);
    const abiCookie = abiLogin.headers['set-cookie'];
    assert.ok(abiCookie && abiCookie.some((c) => c.startsWith('kottravai_token=') && c.includes('HttpOnly')));

    // Test 3: Simulate browser refresh -> GET /api/auth/me with HttpOnly cookie only
    const meRes = await request(app).get('/api/auth/me').set('Cookie', abiCookie);
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.data.name, 'Abi');
    assert.equal(meRes.body.data.email, 'abi@pollachi.in');
    assert.equal(meRes.body.data.address, '14, Udumalai Road, Pollachi, Tamil Nadu');
    assert.equal(meRes.body.data.code, undefined);

    // Edit address & place order with edited address
    const profUpdate = await request(app)
      .patch('/api/customer/profile')
      .set('Cookie', abiCookie)
      .send({ address: '22, Kovai Road, Pollachi, Tamil Nadu' });
    assert.equal(profUpdate.status, 200);
    assert.equal(profUpdate.body.data.address, '22, Kovai Road, Pollachi, Tamil Nadu');

    const abiOrder = await request(app)
      .post('/api/customer/orders')
      .set('Cookie', abiCookie)
      .send({
        companyId,
        items: [{ productId: finishedProductId, quantity: 1 }],
        shippingAddress: '99, Mahalingapuram, Pollachi, Tamil Nadu',
      });
    assert.equal(abiOrder.status, 201);
    assert.equal(abiOrder.body.data.shippingAddress, '99, Mahalingapuram, Pollachi, Tamil Nadu');

    // Change password & verify login with new password
    const pwdChange = await request(app)
      .patch('/api/customer/password')
      .set('Cookie', abiCookie)
      .send({ currentPassword: 'AbiPassword@1', newPassword: 'AbiPassword@2' });
    assert.equal(pwdChange.status, 200);

    const reLogin = await request(app)
      .post('/api/auth/customer/login')
      .send({ email: 'abi@pollachi.in', password: 'AbiPassword@2' });
    assert.equal(reLogin.status, 200);
    assert.equal(reLogin.body.data.user.id, abiId);

    // Test 4: Legacy customer with customerCode migrates cleanly and keeps existing orders
    const legacyHash = await Customer.hashPassword('Legacy@123');
    const legacyInsert = await Customer.collection.insertOne({
      customerCode: 'CUS-9999',
      name: 'Legacy Customer',
      email: 'legacy@example.com',
      phone: '9999988888',
      passwordHash: legacyHash,
      address: 'Erode, Tamil Nadu',
      preferredLanguage: 'en',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    await CustomerOrder.create({
      orderCode: 'ORD-99999',
      customerId: legacyInsert.insertedId,
      companyId,
      clusterId: 'pottery',
      items: [
        {
          productId: finishedProductId,
          clusterId: 'pottery',
          nameEn: 'Terracotta Pot',
          nameTa: 'மண் பானை',
          unit: 'piece',
          quantity: 1,
          unitPrice: 250,
          lineTotal: 250,
        },
      ],
      estimatedTotal: 250,
      finalTotal: 250,
      status: 'delivered',
      shippingAddress: 'Erode, Tamil Nadu',
    });

    await migrateLegacyCustomers();

    const legacyLogin = await request(app)
      .post('/api/auth/customer/login')
      .send({ email: 'legacy@example.com', password: 'Legacy@123' });
    assert.equal(legacyLogin.status, 200);
    const legacyCookie = legacyLogin.headers['set-cookie'];

    const legacyOrders = await request(app).get('/api/customer/orders').set('Cookie', legacyCookie);
    assert.equal(legacyOrders.status, 200);
    assert.equal(legacyOrders.body.data.length, 1);
    assert.equal(legacyOrders.body.data[0].orderCode, 'ORD-99999');
  });
});
