const { connectDB, disconnectDB } = require('../config/db');
const env = require('../config/env');
const { getClusterConfig, CLUSTER_IDS } = require('../config/clusters');
const { generateCode, Counter } = require('../models/Counter');
const Company = require('../models/Company');
const CompanyProduct = require('../models/CompanyProduct');
const UserAccount = require('../models/UserAccount');
const Customer = require('../models/Customer');
const StockRequest = require('../models/StockRequest');
const CustomerOrder = require('../models/CustomerOrder');
const StockItem = require('../models/StockItem');
const Employee = require('../models/Employee');
const Attendance = require('../models/Attendance');
const ProductionEntry = require('../models/ProductionEntry');
const PaymentIncome = require('../models/PaymentIncome');
const QualityCheck = require('../models/QualityCheck');
const WorkflowAssignment = require('../models/WorkflowAssignment');
const LedgerEntry = require('../models/LedgerEntry');
const Notification = require('../models/Notification');
const { CLUSTER_SEED_PROFILES } = require('./clusterSeedData');

function buildPastDates(daysCount = 26) {
  const dates = [];
  const base = new Date();
  let offset = 1;
  while (dates.length < daysCount) {
    const dt = new Date(base.getTime() - offset * 86400000);
    if (dt.getUTCDay() !== 0) {
      dates.push(dt.toISOString().slice(0, 10));
    }
    offset += 1;
  }
  return dates.reverse();
}

async function seedDatabase({ disconnectAfter = true } = {}) {
  await connectDB();

  await Promise.all([
    Company.deleteMany({}),
    CompanyProduct.deleteMany({}),
    UserAccount.deleteMany({}),
    Customer.deleteMany({}),
    StockRequest.deleteMany({}),
    CustomerOrder.deleteMany({}),
    StockItem.deleteMany({}),
    Employee.deleteMany({}),
    Attendance.deleteMany({}),
    ProductionEntry.deleteMany({}),
    PaymentIncome.deleteMany({}),
    QualityCheck.deleteMany({}),
    WorkflowAssignment.deleteMany({}),
    LedgerEntry.deleteMany({}),
    Notification.deleteMany({}),
    Counter.deleteMany({}),
  ]);

  // 1. Super Admin
  const adminHash = await UserAccount.hashPassword(env.superAdmin.password);
  await UserAccount.create({
    role: 'super_admin',
    clusterId: null,
    unitName: env.superAdmin.name,
    unitNameTa: 'கொற்றவை முதன்மை நிர்வாகி',
    email: env.superAdmin.email.toLowerCase(),
    passwordHash: adminHash,
    preferredLanguage: 'en',
  });

  // 2. 3 Demo Companies with Logos, Raw Materials & Cluster-Routed Finished Products
  const companyPass = await Company.hashPassword('Company@123');
  const companiesData = [
    {
      name: 'Kaveri Earth & Mineral Suppliers',
      email: 'kaveri@suppliers.in',
      address: '14, Riverbank Road, Thanjavur, Tamil Nadu',
      phone: '+91-9840011101',
      gstNumber: '33AAACK1111A1Z5',
      description: 'Natural alluvial pottery clay, mineral glazes, terracotta water pots, and diyas.',
      logo: '/images/companies/comp-1.svg',
      preferredLanguage: 'ta',
      products: [
        {
          sku: 'KAV-CLAY-01',
          clusterId: 'pottery',
          nameEn: 'Alluvial Terracotta Clay',
          nameTa: 'வண்டல் மண்பாண்ட களிமண்',
          descriptionEn: 'Filtered alluvial river clay ready for wheel throwing.',
          descriptionTa: 'சக்கர வடிவமைப்புக்குத் தயாரான சுத்திகரிக்கப்பட்ட வண்டல் களிமண்.',
          category: 'clay',
          unit: 'kg',
          price: 25,
          stockQuantity: 1500,
          image: '/images/clusters/pottery.jpg',
          isRawMaterial: true,
        },
        {
          sku: 'KAV-OX-02',
          clusterId: 'pottery',
          nameEn: 'Natural Red Ochre Pigment',
          nameTa: 'இயற்கை செம்மண் வண்ணப்பொடி',
          descriptionEn: 'Organic mineral terracotta slip pigment for traditional finish.',
          descriptionTa: 'பாரம்பரிய சுடுமண் பூச்சுக்கான இயற்கை செம்மண் பொடி.',
          category: 'colouring_finishing',
          unit: 'kg',
          price: 180,
          stockQuantity: 350,
          image: '/images/clusters/pottery.jpg',
          isRawMaterial: true,
        },
        {
          sku: 'KAV-POT-03',
          clusterId: 'pottery',
          nameEn: 'Handcrafted Clay Water Pot',
          nameTa: 'கைவினை மண் குடிநீர் பானை',
          descriptionEn: 'Naturally cooling 10L terracotta matka crafted by Manamadurai potters.',
          descriptionTa: 'மானாமதுரை குயவர்கள் செய்த இயற்கை குளிர்ச்சி தரும் 10L மண் பானை.',
          category: 'pottery',
          unit: 'piece',
          price: 350,
          stockQuantity: 180,
          image: '/images/clusters/pottery.jpg',
          isRawMaterial: false,
        },
        {
          sku: 'KAV-DIYA-04',
          clusterId: 'pottery',
          nameEn: 'Festive Terracotta Clay Diyas (Box of 12)',
          nameTa: 'திருவிழா சுடுமண் அகல் விளக்குகள் (12)',
          descriptionEn: 'Hand-molded earthen lamps for festivals and eco-friendly decor.',
          descriptionTa: 'பண்டிகைகளுக்கான கைவினை மண் அகல் விளக்குத் தொகுப்பு.',
          category: 'pottery',
          unit: 'box',
          price: 140,
          stockQuantity: 300,
          image: '/images/clusters/pottery.jpg',
          isRawMaterial: false,
        },
      ],
    },
    {
      name: 'Madurai Loom & Agro Craft Co.',
      email: 'madurai@loomcraft.in',
      address: '28, Weaver Colony, Madurai, Tamil Nadu',
      phone: '+91-9840022202',
      gstNumber: '33AAACM2222B1Z8',
      description: 'Organic cotton yarn, herbal dyes, handloom sarees, and rural millet foods.',
      logo: '/images/companies/comp-2.svg',
      preferredLanguage: 'en',
      products: [
        {
          sku: 'MAD-YRN-01',
          clusterId: 'weaving',
          nameEn: 'Organic Unbleached Cotton Yarn',
          nameTa: 'இயற்கை பருத்தி நூல்',
          descriptionEn: 'Combed organic cotton hank yarn for handloom pit looms.',
          descriptionTa: 'கைத்தறி நெசவுக்கு ஏற்ற இயற்கை பருத்தி நூல்.',
          category: 'raw_yarn_fibre',
          unit: 'kg',
          price: 320,
          stockQuantity: 600,
          image: '/images/clusters/weaving.jpg',
          isRawMaterial: true,
        },
        {
          sku: 'MAD-DYE-02',
          clusterId: 'weaving',
          nameEn: 'Indigo Herbal Natural Dye',
          nameTa: 'அவுரி இயற்கை சாயம்',
          descriptionEn: 'Chemical-free plant indigo dye extract.',
          descriptionTa: 'இரசாயனமற்ற இயற்கை அவுரி இலைச் சாயம்.',
          category: 'dyes_chemicals',
          unit: 'litre',
          price: 450,
          stockQuantity: 220,
          image: '/images/clusters/weaving.jpg',
          isRawMaterial: true,
        },
        {
          sku: 'MAD-SAR-03',
          clusterId: 'weaving',
          nameEn: 'Madurai Sungudi Cotton Saree',
          nameTa: 'மதுரை சுங்குடி பருத்திப் புடவை',
          descriptionEn: 'Authentic hand-dyed cotton handloom saree with traditional temple border.',
          descriptionTa: 'பாரம்பரிய கோவில் கரையுடன் கூடிய மதுரை சுங்குடி கைத்தறிப் புடவை.',
          category: 'weaving',
          unit: 'piece',
          price: 1650,
          stockQuantity: 110,
          image: '/images/clusters/weaving.jpg',
          isRawMaterial: false,
        },
        {
          sku: 'MAD-TWL-04',
          clusterId: 'weaving',
          nameEn: 'Handloom Cotton Towel Set',
          nameTa: 'கைத்தறிப் பருத்தித் துண்டு தொகுப்பு',
          descriptionEn: 'Soft, absorbent breathable handwoven cotton towels.',
          descriptionTa: 'மென்மையான கைத்தறி பருத்தித் துண்டு இணை.',
          category: 'weaving',
          unit: 'pair',
          price: 380,
          stockQuantity: 200,
          image: '/images/clusters/weaving.jpg',
          isRawMaterial: false,
        },
        {
          sku: 'MAD-PKL-05',
          clusterId: 'foods',
          nameEn: 'Homemade Mango Pickle (500g)',
          nameTa: 'வீட்டு மாங்காய் ஊறுகாய் (500g)',
          descriptionEn: 'Sun-cured raw mango pickle in cold-pressed sesame oil.',
          descriptionTa: 'மரசெக்கு நல்லெண்ணெயில் தயாரித்த பாரம்பரிய மாங்காய் ஊறுகாய்.',
          category: 'foods',
          unit: 'jar',
          price: 240,
          stockQuantity: 250,
          image: '/images/clusters/foods.jpg',
          isRawMaterial: false,
        },
      ],
    },
    {
      name: 'Chettinad Timber & Millet Enterprise',
      email: 'chettinad@enterprise.in',
      address: '9, Craft Market Street, Karaikudi, Tamil Nadu',
      phone: '+91-9840033303',
      gstNumber: '33AAACC3333C1Z2',
      description: 'Seasoned neem/teak timber, millet grains, herbal spice powders, and eco wooden crafts.',
      logo: '/images/companies/comp-3.svg',
      preferredLanguage: 'ta',
      products: [
        {
          sku: 'CHT-TIM-01',
          clusterId: 'woodworks',
          nameEn: 'Seasoned Neem Wood Timber',
          nameTa: 'பதப்படுத்தப்பட்ட வேப்ப மரம்',
          descriptionEn: 'Kiln-seasoned neem hardwood ready for carving & joinery.',
          descriptionTa: 'மரவேலைக்குப் பதப்படுத்தப்பட்ட வேப்ப மரம்.',
          category: 'timber',
          unit: 'cft',
          price: 1100,
          stockQuantity: 260,
          image: '/images/clusters/woodworks.jpg',
          isRawMaterial: true,
        },
        {
          sku: 'CHT-MIL-02',
          clusterId: 'foods',
          nameEn: 'Organic Foxtail Millet Grain',
          nameTa: 'இயற்கை தினை அரிசி',
          descriptionEn: 'Farm-fresh unpolished foxtail millet for homemade snacks and flour.',
          descriptionTa: 'பண்ணையிலிருந்து நேரடியாகப் பெற்ற இயற்கை தினை அரிசி.',
          category: 'raw_ingredients',
          unit: 'kg',
          price: 95,
          stockQuantity: 800,
          image: '/images/clusters/foods.jpg',
          isRawMaterial: true,
        },
        {
          sku: 'CHT-BOWL-03',
          clusterId: 'woodworks',
          nameEn: 'Hand-Carved Neem Serving Bowl',
          nameTa: 'கைச்செதுக்கு வேப்ப மரக் கிண்ணம்',
          descriptionEn: 'Food-safe beeswax polished neem wood serving bowl.',
          descriptionTa: 'தேன்மெழுகு பாலிஷ் செய்யப்பட்ட வேப்ப மரக் கிண்ணம்.',
          category: 'woodworks',
          unit: 'piece',
          price: 480,
          stockQuantity: 140,
          image: '/images/clusters/woodworks.jpg',
          isRawMaterial: false,
        },
        {
          sku: 'CHT-TOY-04',
          clusterId: 'woodworks',
          nameEn: 'Traditional Lacquered Wooden Toys',
          nameTa: 'பாரம்பரிய அரக்கு மரப் பொம்மைகள்',
          descriptionEn: 'Non-toxic natural lacquer painted heirloom wooden toy set.',
          descriptionTa: 'இயற்கை அரக்கு வண்ணம் பூசிய பாரம்பரிய மரப் பொம்மைகள்.',
          category: 'woodworks',
          unit: 'set',
          price: 390,
          stockQuantity: 175,
          image: '/images/clusters/woodworks.jpg',
          isRawMaterial: false,
        },
        {
          sku: 'CHT-MIL-05',
          clusterId: 'foods',
          nameEn: 'Millet Laddu & Murukku Combo Pack',
          nameTa: 'சிறுதானிய லட்டு & முறுக்கு பொட்டலம்',
          descriptionEn: 'Freshly prepared traditional millet snacks with palm jaggery.',
          descriptionTa: 'பனை வெல்லத்துடன் தயாரித்த சிறுதானிய லட்டு மற்றும் முறுக்கு.',
          category: 'foods',
          unit: 'pack',
          price: 160,
          stockQuantity: 320,
          image: '/images/clusters/foods.jpg',
          isRawMaterial: false,
        },
      ],
    },
  ];

  const createdCompanies = [];
  const createdProducts = [];

  for (const cData of companiesData) {
    const companyCode = await generateCode('company_code', 'KOT-C-', 4);
    const company = await Company.create({
      companyCode,
      name: cData.name,
      email: cData.email,
      passwordHash: companyPass,
      address: cData.address,
      phone: cData.phone,
      gstNumber: cData.gstNumber,
      description: cData.description,
      logo: cData.logo,
      preferredLanguage: cData.preferredLanguage,
    });
    createdCompanies.push(company);

    for (const p of cData.products) {
      const prod = await CompanyProduct.create({ companyId: company._id, ...p });
      createdProducts.push(prod);
    }
  }

  // 3. 4 Cluster Users
  const clusterPass = await UserAccount.hashPassword('Cluster@123');
  const clustersSeed = [
    {
      clusterId: 'pottery',
      unitName: 'Manamadurai Pottery Artisan Unit',
      unitNameTa: 'மானாமதுரை மண்பாண்ட கைவினைஞர் அலகு',
      email: 'pottery@kottravai.ai',
      phone: '+91-9443010001',
      address: 'Pottery Street, Manamadurai, Sivaganga',
      preferredLanguage: 'ta',
    },
    {
      clusterId: 'weaving',
      unitName: 'Kanchipuram Rural Weaving Unit',
      unitNameTa: 'காஞ்சிபுரம் கிராமிய நெசவு அலகு',
      email: 'weaving@kottravai.ai',
      phone: '+91-9443010002',
      address: 'Handloom Nagar, Kanchipuram',
      preferredLanguage: 'en',
    },
    {
      clusterId: 'foods',
      unitName: 'Dindigul Women Homemade Foods Unit',
      unitNameTa: 'திண்டுக்கல் மகளிர் வீட்டு உணவு அலகு',
      email: 'foods@kottravai.ai',
      phone: '+91-9443010003',
      address: 'SHG Center, Dindigul',
      preferredLanguage: 'ta',
    },
    {
      clusterId: 'woodworks',
      unitName: 'Kallakurichi Woodcraft Artisan Unit',
      unitNameTa: 'கள்ளக்குறிச்சி மரவேலை கைவினை அலகு',
      email: 'woodworks@kottravai.ai',
      phone: '+91-9443010004',
      address: 'Artisan Park, Kallakurichi',
      preferredLanguage: 'en',
    },
  ];

  const clusterUsers = {};
  for (const cu of clustersSeed) {
    clusterUsers[cu.clusterId] = await UserAccount.create({
      role: 'cluster_user',
      ...cu,
      passwordHash: clusterPass,
    });
  }

  // Drop legacy customerCode_1 index if present from earlier versions
  try {
    await Customer.collection.dropIndex('customerCode_1');
  } catch {
    // Index does not exist
  }

  // 4. 3 Customers (Email-based login, no Customer ID)
  const customerPass = await Customer.hashPassword('Customer@123');
  const customersSeed = [
    { name: 'Anitha Krishnan', email: 'anitha@example.com', phone: '+91-9789012341', address: '18, New Scheme Road, Pollachi, Tamil Nadu', preferredLanguage: 'ta' },
    { name: 'Karthik Sundaram', email: 'karthik@example.com', phone: '+91-9789012342', address: '45, RS Puram, Coimbatore, Tamil Nadu', preferredLanguage: 'en' },
    { name: 'Meenakshi Velu', email: 'meenakshi@example.com', phone: '+91-9789012343', address: '7, KK Nagar, Trichy, Tamil Nadu', preferredLanguage: 'ta' },
  ];

  const customers = [];
  for (const cust of customersSeed) {
    customers.push(await Customer.create({ ...cust, passwordHash: customerPass }));
  }

  // 5. Populate All 4 Clusters (15+ Stock, 10 Employees w/ unique photos, 26 days Attendance, Production, Sales, Wages, Quality, Workflow)
  const workingDates = buildPastDates(26);
  let empGlobalIndex = 1;

  for (const clusterId of CLUSTER_IDS) {
    const profile = CLUSTER_SEED_PROFILES[clusterId];
    const clusterCfg = getClusterConfig(clusterId);
    const clusterUser = clusterUsers[clusterId];

    // 5a. 15 Stock items per cluster
    const stockDocs = profile.stock.map((s) => ({
      clusterId,
      categoryKey: s.cat,
      nameEn: s.en,
      nameTa: s.ta,
      isLoadResource: Boolean(s.load),
      quantity: s.load ? null : s.qty,
      loadCount: s.load || 1,
      unit: s.load ? 'load' : s.unit,
      unitPrice: s.price,
      totalCost: s.load ? s.load * s.price : s.qty * s.price,
      batchNumber: s.batch || '',
      manufactureDate: s.batch ? new Date('2026-11-15') : null,
      expiryDate: s.batch ? new Date('2027-08-15') : null,
      lastUpdatedBy: clusterUser._id,
    }));
    await StockItem.insertMany(stockDocs);

    // 5b. 10 Employees per cluster (40 total) with unique photos
    const empDocs = [];
    for (let i = 0; i < profile.employees.length; i += 1) {
      const e = profile.employees[i];
      const empCode = await generateCode(`emp_${clusterId}`, `${clusterId.slice(0, 3).toUpperCase()}-E-`, 4);
      const photoPath = `/images/employees/emp-${String(empGlobalIndex).padStart(2, '0')}.svg`;
      empGlobalIndex += 1;

      const birthYear = 2026 - e.age;
      const emp = await Employee.create({
        clusterId,
        clusterNameEn: clusterCfg.nameEn,
        clusterNameTa: clusterCfg.nameTa,
        employeeCode: empCode,
        photo: photoPath,
        name: e.name,
        age: e.age,
        dob: new Date(`${birthYear}-05-${String((i % 25) + 1).padStart(2, '0')}`),
        gender: e.gender,
        address: `${10 + i}, Craft Colony, ${clusterUser.address}`,
        phone: `+91-98765${String(10000 + empGlobalIndex * 37).slice(-5)}`,
        dailyWage: e.wage,
        pieceRateBonus: 12,
        skillRole: e.designation,
        designation: e.designation,
        designationTa: e.designationTa,
        joiningDate: new Date(`2024-0${(i % 8) + 1}-10`),
      });
      empDocs.push(emp);
    }

    // 5c. 26 days of Attendance for all 10 employees in this cluster (~1040 total records across 4 clusters)
    const attendanceBatch = [];
    for (let dIdx = 0; dIdx < workingDates.length; dIdx += 1) {
      const dateStr = workingDates[dIdx];
      for (let eIdx = 0; eIdx < empDocs.length; eIdx += 1) {
        const emp = empDocs[eIdx];
        const seedMod = (dIdx + eIdx * 3) % 13;
        const fnPresent = seedMod !== 0;
        const anPresent = seedMod !== 0 && seedMod !== 6;
        const status = fnPresent && anPresent ? 'present' : fnPresent || anPresent ? 'half_day' : 'absent';
        const dayFraction = (fnPresent ? 0.5 : 0) + (anPresent ? 0.5 : 0);
        const workUnits = status === 'present' ? 12 + (eIdx % 6) : status === 'half_day' ? 6 : 0;
        const wageEarned = Number((dayFraction * emp.dailyWage + workUnits * emp.pieceRateBonus).toFixed(2));

        attendanceBatch.push({
          clusterId,
          employeeId: emp._id,
          date: dateStr,
          fnPresent,
          anPresent,
          status,
          workDone: status === 'absent' ? 'On leave' : `${workUnits} ${clusterCfg.defaultOutputUnit}(s) crafted`,
          workDoneTa: status === 'absent' ? 'விடுப்பு' : `${workUnits} ${clusterCfg.defaultOutputUnitTa} உருவாக்கம்`,
          workUnits,
          wageEarned,
          isLocked: true,
          lockedAt: new Date(`${dateStr}T17:30:00Z`),
          recordedBy: clusterUser._id,
        });
      }
    }
    await Attendance.insertMany(attendanceBatch);

    // 5d. Production, Income, Wage Payouts & Ledger
    let runningIncome = 0;
    let runningWage = 0;

    for (let pIdx = 0; pIdx < profile.production.length; pIdx += 1) {
      const p = profile.production[pIdx];
      const batchCode = await generateCode(`prod_${clusterId}`, `PRD-${clusterId.slice(0, 3).toUpperCase()}-`, 4);
      const totalCost = p.mat + p.ld + p.lab;
      const costPerUnit = Number((totalCost / p.prod).toFixed(2));
      const totalRevenue = Number((p.sold * p.price).toFixed(2));
      const prodDate = new Date(Date.now() - (pIdx * 6 + 2) * 86400000);

      const prodDoc = await ProductionEntry.create({
        clusterId,
        batchCode,
        productNameEn: p.en,
        productNameTa: p.ta,
        unit: p.unit,
        quantityProduced: p.prod,
        quantitySold: p.sold,
        unitSellingPrice: p.price,
        materialCostUsed: p.mat,
        loadCostUsed: p.ld,
        laborCostAllocated: p.lab,
        costPerUnit,
        totalRevenue,
        productionDate: prodDate,
        createdBy: clusterUser._id,
      });

      runningIncome = Number((runningIncome + totalRevenue).toFixed(2));
      await PaymentIncome.create({
        clusterId,
        entryKind: 'income',
        sourceEn: `Batch Sales: ${p.en}`,
        sourceTa: `தொகுதி விற்பனை: ${p.ta}`,
        productionEntryId: prodDoc._id,
        amount: totalRevenue,
        runningTotal: runningIncome,
        paymentMethod: pIdx % 2 === 0 ? 'upi' : 'bank_transfer',
        entryDate: prodDate,
        recordedBy: clusterUser._id,
      });
    }

    // Pay wages to first 3 employees so wage history is populated while keeping amounts realistic (< 20,000)
    for (let wIdx = 0; wIdx < 3; wIdx += 1) {
      const emp = empDocs[wIdx];
      const payout = emp.dailyWage * 5;
      runningWage += payout;
      await PaymentIncome.create({
        clusterId,
        entryKind: 'wage_payment',
        employeeId: emp._id,
        daysWorked: 10,
        workUnits: 120,
        amount: payout,
        runningTotal: runningWage,
        paymentMethod: 'bank_transfer',
        entryDate: new Date(Date.now() - (wIdx + 2) * 86400000),
        recordedBy: clusterUser._id,
      });
      await LedgerEntry.create({
        clusterId,
        entryType: 'wage_payout',
        descriptionEn: `Wage payout to ${emp.name} (${emp.employeeCode})`,
        descriptionTa: `${emp.name} (${emp.employeeCode}) கூலி வழங்கல்`,
        amount: payout,
        paymentStatus: 'paid',
      });
    }

    // 5e. Quality Checks
    for (const q of profile.quality) {
      const defectCount = q.checked - q.passed;
      await QualityCheck.create({
        clusterId,
        batchCode: q.batch,
        productNameEn: q.en,
        productNameTa: q.ta,
        inspectorName: empDocs[9].name,
        totalChecked: q.checked,
        passedCount: q.passed,
        defectCount,
        defectRatePercent: Number(((defectCount / q.checked) * 100).toFixed(2)),
        status: q.status,
        grade: q.grade,
        defects: q.defects,
        notes: 'Batch inspected against Kottravai quality standards.',
        notesTa: 'கொற்றவை தர நிலைகளின்படி தொகுதி பரிசோதிக்கப்பட்டது.',
      });
    }

    // 5f. Workflow Assignments
    const stage1 = clusterCfg.workflowStages[0];
    const stage2 = clusterCfg.workflowStages[1] || stage1;
    const woCode = await generateCode(`wf_${clusterId}`, `WO-${clusterId.slice(0, 3).toUpperCase()}-`, 4);
    await WorkflowAssignment.create({
      clusterId,
      workOrderCode: woCode,
      titleEn: `${clusterCfg.nameEn} Monthly Order Batch`,
      titleTa: `${clusterCfg.nameTa} மாதாந்திர ஆர்டர் தொகுதி`,
      targetQuantity: 100,
      completedQuantity: 60,
      assignedArtisans: [empDocs[0]._id, empDocs[1]._id],
      currentStageKey: stage2.key,
      stageHistory: [
        { stageKey: stage1.key, stageNameEn: stage1.nameEn, stageNameTa: stage1.nameTa },
        { stageKey: stage2.key, stageNameEn: stage2.nameEn, stageNameTa: stage2.nameTa },
      ],
      status: 'in_progress',
    });
  }

  // 6. Stock Requests (pending + accepted + partially_accepted + rejected) & Procurement Ledger
  const clayProd = createdProducts.find((p) => p.sku === 'KAV-CLAY-01');
  const yarnProd = createdProducts.find((p) => p.sku === 'MAD-YRN-01');
  const milletProd = createdProducts.find((p) => p.sku === 'CHT-MIL-02');
  const timberProd = createdProducts.find((p) => p.sku === 'CHT-TIM-01');

  const reqSeeds = [
    {
      clusterId: 'pottery',
      company: createdCompanies[0],
      product: clayProd,
      cat: 'clay',
      reqQty: 150,
      allowQty: 0,
      status: 'pending',
      notes: 'Clay needed for Pongal pot batch',
    },
    {
      clusterId: 'weaving',
      company: createdCompanies[1],
      product: yarnProd,
      cat: 'raw_yarn_fibre',
      reqQty: 40,
      allowQty: 40,
      status: 'accepted',
      notes: 'Cotton yarn for Sungudi saree batch',
    },
    {
      clusterId: 'foods',
      company: createdCompanies[2],
      product: milletProd,
      cat: 'raw_ingredients',
      reqQty: 120,
      allowQty: 90,
      status: 'partially_accepted',
      notes: 'Foxtail millet grain requirement',
    },
    {
      clusterId: 'woodworks',
      company: createdCompanies[2],
      product: timberProd,
      cat: 'timber',
      reqQty: 15,
      allowQty: 15,
      status: 'accepted',
      notes: 'Seasoned neem timber for serving bowls',
    },
  ];

  for (const rs of reqSeeds) {
    const reqCode = await generateCode('stock_request_code', 'REQ-', 5);
    const lineTotal = rs.allowQty * rs.product.price;
    const reqDoc = await StockRequest.create({
      requestCode: reqCode,
      clusterId: rs.clusterId,
      userId: clusterUsers[rs.clusterId]._id,
      companyId: rs.company._id,
      items: [
        {
          companyProductId: rs.product._id,
          materialNameEn: rs.product.nameEn,
          materialNameTa: rs.product.nameTa,
          targetCategoryKey: rs.cat,
          unit: rs.product.unit,
          requestedQuantity: rs.reqQty,
          allowedQuantity: rs.allowQty,
          unitPrice: rs.product.price,
          lineTotal,
        },
      ],
      notes: rs.notes,
      status: rs.status,
      totalAmount: lineTotal,
      paymentStatus: 'skipped',
      reviewedAt: rs.status === 'pending' ? null : new Date(),
      reviewedBy: rs.status === 'pending' ? null : rs.company._id,
    });

    if (rs.allowQty > 0) {
      await LedgerEntry.create({
        clusterId: rs.clusterId,
        entryType: 'procurement',
        companyId: rs.company._id,
        companyName: rs.company.name,
        stockRequestId: reqDoc._id,
        descriptionEn: `Raw material procurement (${reqCode}) from ${rs.company.name}`,
        descriptionTa: `${rs.company.name} இடமிருந்து மூலப்பொருள் கொள்முதல் (${reqCode})`,
        items: [
          {
            materialNameEn: rs.product.nameEn,
            materialNameTa: rs.product.nameTa,
            quantity: rs.allowQty,
            unit: rs.product.unit,
            unitPrice: rs.product.price,
            lineTotal,
          },
        ],
        amount: lineTotal,
        paymentStatus: 'skipped',
      });
    }
  }

  // 7. Customer Orders Routed Across All 4 Clusters (placed, in_production, ready, delivered)
  const potFin = createdProducts.find((p) => p.sku === 'KAV-POT-03');
  const sareeFin = createdProducts.find((p) => p.sku === 'MAD-SAR-03');
  const pickleFin = createdProducts.find((p) => p.sku === 'MAD-PKL-05');
  const bowlFin = createdProducts.find((p) => p.sku === 'CHT-BOWL-03');

  const orderSeeds = [
    { prod: potFin, comp: createdCompanies[0], cust: customers[0], qty: 5, status: 'placed', progress: 0 },
    { prod: sareeFin, comp: createdCompanies[1], cust: customers[1], qty: 2, status: 'in_production', progress: 55 },
    { prod: pickleFin, comp: createdCompanies[1], cust: customers[2], qty: 4, status: 'ready', progress: 80 },
    { prod: bowlFin, comp: createdCompanies[2], cust: customers[0], qty: 3, status: 'delivered', progress: 100 },
  ];

  for (const os of orderSeeds) {
    const ordCode = await generateCode('customer_order_code', 'ORD-', 5);
    const cCfg = getClusterConfig(os.prod.clusterId);
    const total = os.qty * os.prod.price;
    const history = [{ status: 'placed', note: 'Order placed by customer', changedByRole: 'customer', changedAt: new Date(Date.now() - 4 * 86400000) }];
    if (os.status !== 'placed') {
      history.push({ status: 'accepted', note: `Accepted by ${cCfg.nameEn}`, changedByRole: 'cluster_user', changedAt: new Date(Date.now() - 3 * 86400000) });
    }
    if (['in_production', 'ready', 'delivered'].includes(os.status)) {
      history.push({ status: 'in_production', note: 'Artisan production started', changedByRole: 'cluster_user', changedAt: new Date(Date.now() - 2 * 86400000) });
    }
    if (['ready', 'delivered'].includes(os.status)) {
      history.push({ status: 'ready', note: 'Packed and ready for dispatch', changedByRole: 'cluster_user', changedAt: new Date(Date.now() - 86400000) });
    }
    if (os.status === 'delivered') {
      history.push({ status: 'out_for_delivery', note: 'Dispatched via rural courier', changedByRole: 'cluster_user', changedAt: new Date(Date.now() - 43200000) });
      history.push({ status: 'delivered', note: 'Delivered to customer', changedByRole: 'cluster_user', changedAt: new Date() });
    }

    await CustomerOrder.create({
      orderCode: ordCode,
      customerId: os.cust._id,
      companyId: os.comp._id,
      clusterId: os.prod.clusterId,
      clusterNameEn: cCfg.nameEn,
      clusterNameTa: cCfg.nameTa,
      items: [
        {
          productId: os.prod._id,
          clusterId: os.prod.clusterId,
          nameEn: os.prod.nameEn,
          nameTa: os.prod.nameTa,
          image: os.prod.image,
          unit: os.prod.unit,
          quantity: os.qty,
          unitPrice: os.prod.price,
          lineTotal: total,
        },
      ],
      estimatedTotal: total,
      finalTotal: total,
      status: os.status,
      productionProgress: os.progress,
      expectedDeliveryDate: new Date(Date.now() + 4 * 86400000),
      shippingAddress: os.cust.address,
      paymentStatus: 'skipped',
      statusHistory: history,
    });
  }

  // eslint-disable-next-line no-console
  console.log('Full cluster-wise seed completed (40 employees, 60 stock items, 1040 attendance records, 3 companies, 4 clusters, orders).');

  if (disconnectAfter) {
    await disconnectDB();
  }
}

if (require.main === module) {
  seedDatabase()
    .then(() => process.exit(0))
    .catch((err) => {
      // eslint-disable-next-line no-console
      console.error('Seed failed:', err);
      process.exit(1);
    });
}

module.exports = { seedDatabase };
