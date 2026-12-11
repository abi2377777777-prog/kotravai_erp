const Employee = require('../models/Employee');
const Attendance = require('../models/Attendance');
const { getClusterConfig } = require('../config/clusters');
const { generateCode } = require('../models/Counter');
const { resolveBilingualPair } = require('../services/translationService');
const { AppError, asyncHandler } = require('../utils/errors');
const { sendSuccess } = require('../utils/i18n');
const { parsePagination, buildSearchFilter, paginationMeta } = require('../utils/pagination');

function addOneDay(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + 1));
  return dt.toISOString().slice(0, 10);
}

const createEmployee = asyncHandler(async (req, res) => {
  const clusterId = req.clusterId;
  const clusterCfg = getClusterConfig(clusterId);
  const activeLang = req.lang || 'en';
  const {
    photo,
    name,
    age,
    dob,
    gender,
    address,
    phone,
    dailyWage,
    pieceRateBonus,
    skillRole,
    designation,
    designationTa,
    joiningDate,
  } = req.body;

  const desigPair = await resolveBilingualPair({
    enValue: designation || skillRole,
    taValue: designationTa,
    singleValue: designation || skillRole || 'Artisan',
    activeLang,
  });

  const employeeCode = await generateCode(`emp_${clusterId}`, `${clusterId.slice(0, 3).toUpperCase()}-E-`, 4);

  const employee = await Employee.create({
    clusterId,
    clusterNameEn: clusterCfg?.nameEn || clusterId,
    clusterNameTa: clusterCfg?.nameTa || clusterId,
    employeeCode,
    photo: photo || '',
    name,
    age,
    dob: new Date(dob),
    gender,
    address,
    phone,
    dailyWage: dailyWage ?? 400,
    pieceRateBonus: pieceRateBonus ?? 0,
    skillRole: desigPair.en || 'Artisan',
    designation: desigPair.en || 'Artisan',
    designationTa: desigPair.ta || 'கைவினைஞர்',
    joiningDate: joiningDate ? new Date(joiningDate) : new Date(),
    translationStatus: desigPair.translationStatus,
  });

  return sendSuccess(res, req, {
    statusCode: 201,
    messageCode: 'EMPLOYEE_SAVED',
    data: employee,
  });
});

const listEmployees = asyncHandler(async (req, res) => {
  const { page, limit, skip, search, sort } = parsePagination(req.query);
  const filter = {
    clusterId: req.clusterId,
    isActive: true,
    ...buildSearchFilter(search, ['name', 'employeeCode', 'phone', 'skillRole', 'designation', 'designationTa']),
  };

  const [employees, total] = await Promise.all([
    Employee.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Employee.countDocuments(filter),
  ]);

  return sendSuccess(res, req, {
    messageCode: 'PROFILE_FETCHED',
    data: employees,
    meta: paginationMeta(total, page, limit),
  });
});

const updateEmployee = asyncHandler(async (req, res) => {
  const activeLang = req.lang || 'en';
  const allowed = ['photo', 'name', 'age', 'dob', 'gender', 'address', 'phone', 'dailyWage', 'pieceRateBonus', 'joiningDate', 'isActive'];
  const updates = {};
  for (const key of allowed) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }

  if (req.body.designation !== undefined || req.body.designationTa !== undefined || req.body.skillRole !== undefined) {
    const desigPair = await resolveBilingualPair({
      enValue: req.body.designation || req.body.skillRole,
      taValue: req.body.designationTa,
      activeLang,
    });
    updates.designation = desigPair.en;
    updates.skillRole = desigPair.en;
    updates.designationTa = desigPair.ta;
    updates.translationStatus = desigPair.translationStatus;
  }

  const employee = await Employee.findOneAndUpdate(
    { _id: req.params.id, clusterId: req.clusterId },
    updates,
    { new: true, runValidators: true }
  );
  if (!employee) throw new AppError(404, 'NOT_FOUND');

  return sendSuccess(res, req, {
    messageCode: 'EMPLOYEE_SAVED',
    data: employee,
  });
});

const getCurrentAttendanceDay = asyncHandler(async (req, res) => {
  const latestLocked = await Attendance.findOne({ clusterId: req.clusterId, isLocked: true })
    .sort({ date: -1 })
    .lean();

  const today = new Date().toISOString().slice(0, 10);
  const activeDate = latestLocked ? addOneDay(latestLocked.date) : today;

  return sendSuccess(res, req, {
    messageCode: 'PROFILE_FETCHED',
    data: {
      lastLockedDate: latestLocked ? latestLocked.date : null,
      activeDate,
    },
  });
});

const submitAndLockDayAttendance = asyncHandler(async (req, res) => {
  const clusterId = req.clusterId;
  const activeLang = req.lang || 'en';
  const { date, entries } = req.body;

  const existingLocked = await Attendance.findOne({ clusterId, date, isLocked: true }).lean();
  if (existingLocked) {
    throw new AppError(409, 'ATTENDANCE_DAY_LOCKED', { date });
  }

  const employeeIds = entries.map((e) => e.employeeId);
  const employees = await Employee.find({
    _id: { $in: employeeIds },
    clusterId,
    isActive: true,
  }).lean();

  const empMap = new Map(employees.map((emp) => [String(emp._id), emp]));
  if (empMap.size !== new Set(employeeIds.map(String)).size) {
    throw new AppError(404, 'NOT_FOUND', null, 'One or more employees do not belong to this cluster');
  }

  const docsToCreate = [];
  for (const entry of entries) {
    const emp = empMap.get(String(entry.employeeId));
    const fnPresent = Boolean(entry.fnPresent);
    const anPresent = Boolean(entry.anPresent);
    const dayStatus = fnPresent && anPresent ? 'present' : fnPresent || anPresent ? 'half_day' : 'absent';
    const dayFraction = (fnPresent ? 0.5 : 0) + (anPresent ? 0.5 : 0);
    const workUnits = Number(entry.workUnits || 0);
    const wageEarned = Number(
      (dayFraction * (emp.dailyWage || 0) + workUnits * (emp.pieceRateBonus || 0)).toFixed(2)
    );
    const workPair = await resolveBilingualPair({ singleValue: entry.workDone || '', activeLang });

    docsToCreate.push({
      clusterId,
      employeeId: emp._id,
      date,
      fnPresent,
      anPresent,
      status: dayStatus,
      workDone: workPair.en,
      workDoneTa: workPair.ta,
      workUnits,
      wageEarned,
      isLocked: true,
      lockedAt: new Date(),
      recordedBy: req.user.id,
    });
  }

  const saved = await Attendance.insertMany(docsToCreate);
  const nextDate = addOneDay(date);

  return sendSuccess(res, req, {
    statusCode: 201,
    messageCode: 'ATTENDANCE_SAVED_AND_LOCKED',
    data: {
      lockedDate: date,
      nextDate,
      count: saved.length,
      records: saved,
    },
  });
});

const listAttendanceRecords = asyncHandler(async (req, res) => {
  const filter = { clusterId: req.clusterId };
  if (req.query.date) {
    filter.date = req.query.date;
  } else if (req.query.startDate || req.query.endDate) {
    filter.date = {};
    if (req.query.startDate) filter.date.$gte = req.query.startDate;
    if (req.query.endDate) filter.date.$lte = req.query.endDate;
  }
  if (req.query.employeeId) filter.employeeId = req.query.employeeId;

  const records = await Attendance.find(filter)
    .populate('employeeId', 'employeeCode name designation designationTa skillRole dailyWage photo')
    .sort({ date: -1 })
    .lean();

  return sendSuccess(res, req, {
    messageCode: 'PROFILE_FETCHED',
    data: records,
  });
});

const getMonthlyAttendanceSummary = asyncHandler(async (req, res) => {
  let month = req.query.month;
  if (!month) {
    const latest = await Attendance.findOne({ clusterId: req.clusterId }).sort({ date: -1 }).lean();
    month = latest ? latest.date.slice(0, 7) : new Date().toISOString().slice(0, 7);
  }
  const regex = new RegExp(`^${month}`);

  const summary = await Attendance.aggregate([
    { $match: { clusterId: req.clusterId, date: { $regex: regex } } },
    {
      $group: {
        _id: '$employeeId',
        totalWorkingDays: { $sum: 1 },
        fnSessions: { $sum: { $cond: ['$fnPresent', 1, 0] } },
        anSessions: { $sum: { $cond: ['$anPresent', 1, 0] } },
        presentDays: { $sum: { $cond: [{ $and: ['$fnPresent', '$anPresent'] }, 1, 0] } },
        halfDays: { $sum: { $cond: [{ $ne: ['$fnPresent', '$anPresent'] }, 1, 0] } },
        absentDays: {
          $sum: { $cond: [{ $and: [{ $not: '$fnPresent' }, { $not: '$anPresent' }] }, 1, 0] },
        },
        totalWorkUnits: { $sum: '$workUnits' },
        totalWageEarned: { $sum: '$wageEarned' },
      },
    },
    {
      $lookup: {
        from: 'employees',
        localField: '_id',
        foreignField: '_id',
        as: 'employee',
      },
    },
    { $unwind: { path: '$employee', preserveNullAndEmptyArrays: true } },
    {
      $project: {
        employeeId: '$_id',
        employeeCode: '$employee.employeeCode',
        name: '$employee.name',
        designation: '$employee.designation',
        designationTa: '$employee.designationTa',
        photo: '$employee.photo',
        totalWorkingDays: 1,
        fnSessions: 1,
        anSessions: 1,
        presentDays: 1,
        halfDays: 1,
        absentDays: 1,
        equivalentFullDays: { $multiply: [{ $add: ['$fnSessions', '$anSessions'] }, 0.5] },
        monthlyAttendancePercent: {
          $cond: [
            { $gt: ['$totalWorkingDays', 0] },
            {
              $round: [
                {
                  $multiply: [
                    {
                      $divide: [
                        { $multiply: [{ $add: ['$fnSessions', '$anSessions'] }, 0.5] },
                        '$totalWorkingDays',
                      ],
                    },
                    100,
                  ],
                },
                1,
              ],
            },
            0,
          ],
        },
        totalWorkUnits: 1,
        totalWageEarned: { $round: ['$totalWageEarned', 2] },
      },
    },
    { $sort: { employeeCode: 1 } },
  ]);

  return sendSuccess(res, req, {
    messageCode: 'PROFILE_FETCHED',
    data: { month, employees: summary },
  });
});

module.exports = {
  createEmployee,
  listEmployees,
  updateEmployee,
  getCurrentAttendanceDay,
  submitAndLockDayAttendance,
  listAttendanceRecords,
  getMonthlyAttendanceSummary,
};
