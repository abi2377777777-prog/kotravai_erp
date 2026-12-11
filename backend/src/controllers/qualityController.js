const QualityCheck = require('../models/QualityCheck');
const { resolveBilingualPair } = require('../services/translationService');
const { AppError, asyncHandler } = require('../utils/errors');
const { sendSuccess } = require('../utils/i18n');
const { parsePagination, buildSearchFilter, paginationMeta } = require('../utils/pagination');

const createQualityCheck = asyncHandler(async (req, res) => {
  const clusterId = req.clusterId;
  const activeLang = req.lang || 'en';
  const {
    batchCode,
    productionEntryId,
    productName,
    productNameEn,
    productNameTa,
    inspectorName,
    totalChecked,
    passedCount,
    defectCount,
    status,
    grade,
    defects,
    notes,
    photo,
  } = req.body;

  const total = Number(totalChecked);
  const passed = Number(passedCount);
  const defectsNum = defectCount !== undefined ? Number(defectCount) : Math.max(0, total - passed);
  if (passed + defectsNum > total) {
    throw new AppError(400, 'VALIDATION_ERROR', null, 'passedCount + defectCount cannot exceed totalChecked');
  }

  const [prodPair, notesPair] = await Promise.all([
    resolveBilingualPair({ enValue: productNameEn, taValue: productNameTa, singleValue: productName, activeLang }),
    resolveBilingualPair({ singleValue: notes || '', activeLang }),
  ]);

  const defectRatePercent = total > 0 ? Number(((defectsNum / total) * 100).toFixed(2)) : 0;

  const qc = await QualityCheck.create({
    clusterId,
    batchCode,
    productionEntryId: productionEntryId || null,
    productNameEn: prodPair.en,
    productNameTa: prodPair.ta,
    inspectorName,
    totalChecked: total,
    passedCount: passed,
    defectCount: defectsNum,
    defectRatePercent,
    status,
    grade,
    defects: Array.isArray(defects) ? defects : [],
    notes: notesPair.en,
    notesTa: notesPair.ta,
    translationStatus: prodPair.translationStatus,
    photo: photo || '',
  });

  return sendSuccess(res, req, {
    statusCode: 201,
    messageCode: 'QUALITY_CHECK_SAVED',
    data: qc,
  });
});

const listQualityChecks = asyncHandler(async (req, res) => {
  const { page, limit, skip, search, sort } = parsePagination(req.query);
  const filter = {
    clusterId: req.clusterId,
    ...buildSearchFilter(search, ['batchCode', 'productNameEn', 'productNameTa', 'inspectorName']),
  };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.grade) filter.grade = req.query.grade;

  const [checks, total] = await Promise.all([
    QualityCheck.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    QualityCheck.countDocuments(filter),
  ]);

  return sendSuccess(res, req, {
    messageCode: 'PROFILE_FETCHED',
    data: checks,
    meta: paginationMeta(total, page, limit),
  });
});

const getQualityDefectStats = asyncHandler(async (req, res) => {
  const clusterId = req.clusterId;

  const [overall, byGrade, topDefects] = await Promise.all([
    QualityCheck.aggregate([
      { $match: { clusterId } },
      {
        $group: {
          _id: null,
          totalBatches: { $sum: 1 },
          passedBatches: { $sum: { $cond: [{ $eq: ['$status', 'pass'] }, 1, 0] } },
          failedBatches: { $sum: { $cond: [{ $eq: ['$status', 'fail'] }, 1, 0] } },
          totalUnitsChecked: { $sum: '$totalChecked' },
          totalUnitsPassed: { $sum: '$passedCount' },
          totalUnitsDefective: { $sum: '$defectCount' },
        },
      },
    ]),
    QualityCheck.aggregate([
      { $match: { clusterId } },
      { $group: { _id: '$grade', count: { $sum: 1 } } },
    ]),
    QualityCheck.aggregate([
      { $match: { clusterId } },
      { $unwind: '$defects' },
      { $group: { _id: '$defects', occurrences: { $sum: 1 } } },
      { $sort: { occurrences: -1 } },
      { $limit: 10 },
    ]),
  ]);

  const agg = overall[0] || {
    totalBatches: 0,
    passedBatches: 0,
    failedBatches: 0,
    totalUnitsChecked: 0,
    totalUnitsPassed: 0,
    totalUnitsDefective: 0,
  };

  const overallDefectRatePercent =
    agg.totalUnitsChecked > 0
      ? Number(((agg.totalUnitsDefective / agg.totalUnitsChecked) * 100).toFixed(2))
      : 0;
  const batchPassRatePercent =
    agg.totalBatches > 0 ? Number(((agg.passedBatches / agg.totalBatches) * 100).toFixed(2)) : 0;

  return sendSuccess(res, req, {
    messageCode: 'PROFILE_FETCHED',
    data: {
      ...agg,
      overallDefectRatePercent,
      batchPassRatePercent,
      byGrade,
      topDefects,
    },
  });
});

module.exports = {
  createQualityCheck,
  listQualityChecks,
  getQualityDefectStats,
};
