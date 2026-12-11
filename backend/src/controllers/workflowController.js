const WorkflowAssignment = require('../models/WorkflowAssignment');
const Employee = require('../models/Employee');
const { generateCode } = require('../models/Counter');
const { getClusterConfig, getStageConfig } = require('../config/clusters');
const { resolveBilingualPair } = require('../services/translationService');
const { AppError, asyncHandler } = require('../utils/errors');
const { sendSuccess } = require('../utils/i18n');
const { parsePagination, buildSearchFilter, paginationMeta } = require('../utils/pagination');

const createWorkflowAssignment = asyncHandler(async (req, res) => {
  const clusterId = req.clusterId;
  const clusterConfig = getClusterConfig(clusterId);
  const activeLang = req.lang || 'en';
  const { title, titleEn, titleTa, targetQuantity, assignedArtisans = [], initialStageKey, dueDate, linkedCustomerOrderId, notes } =
    req.body;

  const titlePair = await resolveBilingualPair({ enValue: titleEn, taValue: titleTa, singleValue: title, activeLang });

  const stageKey = initialStageKey || clusterConfig.workflowStages[0].key;
  const stageCfg = getStageConfig(clusterId, stageKey);
  if (!stageCfg) {
    throw new AppError(400, 'VALIDATION_ERROR', {
      stageKey,
      allowedStages: clusterConfig.workflowStages.map((s) => s.key),
    });
  }

  if (assignedArtisans.length > 0) {
    const validCount = await Employee.countDocuments({
      _id: { $in: assignedArtisans },
      clusterId,
      isActive: true,
    });
    if (validCount !== assignedArtisans.length) {
      throw new AppError(400, 'VALIDATION_ERROR', null, 'All assigned artisans must belong to this cluster');
    }
  }

  const workOrderCode = await generateCode(`wf_${clusterId}`, `WO-${clusterId.slice(0, 3).toUpperCase()}-`, 4);

  const assignment = await WorkflowAssignment.create({
    clusterId,
    workOrderCode,
    titleEn: titlePair.en,
    titleTa: titlePair.ta,
    targetQuantity: Number(targetQuantity),
    assignedArtisans,
    currentStageKey: stageCfg.key,
    stageHistory: [
      {
        stageKey: stageCfg.key,
        stageNameEn: stageCfg.nameEn,
        stageNameTa: stageCfg.nameTa,
        notes: 'Workflow created',
      },
    ],
    status: 'planned',
    dueDate: dueDate ? new Date(dueDate) : null,
    linkedCustomerOrderId: linkedCustomerOrderId || null,
    notes: notes || '',
  });

  return sendSuccess(res, req, {
    statusCode: 201,
    messageCode: 'WORKFLOW_SAVED',
    data: assignment,
  });
});

const listWorkflowAssignments = asyncHandler(async (req, res) => {
  const { page, limit, skip, search, sort } = parsePagination(req.query);
  const filter = {
    clusterId: req.clusterId,
    ...buildSearchFilter(search, ['workOrderCode', 'titleEn', 'titleTa', 'currentStageKey']),
  };
  if (req.query.status) filter.status = req.query.status;

  const [items, total] = await Promise.all([
    WorkflowAssignment.find(filter)
      .populate('assignedArtisans', 'employeeCode name skillRole')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    WorkflowAssignment.countDocuments(filter),
  ]);

  return sendSuccess(res, req, {
    messageCode: 'PROFILE_FETCHED',
    data: items,
    meta: paginationMeta(total, page, limit),
  });
});

const updateWorkflowStage = asyncHandler(async (req, res) => {
  const clusterId = req.clusterId;
  const clusterConfig = getClusterConfig(clusterId);
  const { stageKey, status, completedQuantity, assignedArtisans, notes } = req.body;

  const assignment = await WorkflowAssignment.findOne({ _id: req.params.id, clusterId });
  if (!assignment) throw new AppError(404, 'NOT_FOUND');

  if (stageKey) {
    const stageCfg = getStageConfig(clusterId, stageKey);
    if (!stageCfg) {
      throw new AppError(400, 'VALIDATION_ERROR', {
        stageKey,
        allowedStages: clusterConfig.workflowStages.map((s) => s.key),
      });
    }
    assignment.currentStageKey = stageCfg.key;
    assignment.stageHistory.push({
      stageKey: stageCfg.key,
      stageNameEn: stageCfg.nameEn,
      stageNameTa: stageCfg.nameTa,
      notes: notes || '',
      updatedAt: new Date(),
    });
  }

  if (status) assignment.status = status;
  if (completedQuantity !== undefined) assignment.completedQuantity = Number(completedQuantity);
  if (Array.isArray(assignedArtisans)) assignment.assignedArtisans = assignedArtisans;

  await assignment.save();

  return sendSuccess(res, req, {
    messageCode: 'WORKFLOW_SAVED',
    data: assignment,
  });
});

module.exports = {
  createWorkflowAssignment,
  listWorkflowAssignments,
  updateWorkflowStage,
};
