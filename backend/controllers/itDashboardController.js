import ITServiceRequest from '../models/ITServiceRequest.js';
import ITAsset from '../models/ITAsset.js';
import ITAssetMaintenance from '../models/ITAssetMaintenance.js';
import ITAuditLog from '../models/ITAuditLog.js';
import {
  buildRequestVisibilityFilter,
  canViewConfidentialIT,
  escapeRegex,
  isValidObjectId
} from '../services/itService.js';

const OPEN_STATUSES = [
  'submitted',
  'under_review',
  'approved',
  'assigned',
  'in_progress',
  'waiting'
];

/**
 * @desc    IT Management Dashboard KPIs, breakdowns & SLA metrics
 * @route   GET /api/it/dashboard
 * @access  Private (IT_TEAM_ROLES / IT_APPROVER_ROLES)
 */
export const getITDashboard = async (req, res) => {
  try {
    const now = new Date();
    const warrantyCutoff = new Date(now.getTime() + 30 * 86400_000);
    const visibilityFilter = buildRequestVisibilityFilter(req.user);

    const openMatch = { ...visibilityFilter, status: { $in: OPEN_STATUSES } };
    const completedMatch = {
      ...visibilityFilter,
      status: { $in: ['completed', 'verified', 'closed'] }
    };

    const [
      openRequests,
      completedRequests,
      pendingApprovals,
      waitingRequests,
      slaBreachedOpen,
      outstandingSoftware,
      outstandingSecurity,
      byCategory,
      topSubcategories,
      byDepartment,
      recurringAssets,
      mttrAgg,
      assetsInUse,
      assetsInStock,
      assetsInMaintenance,
      expiringWarranties,
      scheduledCheckups,
      recentRequests
    ] = await Promise.all([
      ITServiceRequest.countDocuments(openMatch),
      ITServiceRequest.countDocuments(completedMatch),
      ITServiceRequest.countDocuments({
        ...visibilityFilter,
        approvalStatus: 'pending',
        status: { $nin: ['rejected', 'cancelled'] }
      }),
      ITServiceRequest.countDocuments({ ...visibilityFilter, status: 'waiting' }),
      ITServiceRequest.countDocuments({
        ...openMatch,
        $or: [{ isSlaBreached: true }, { slaDueAt: { $lt: now } }]
      }),
      ITServiceRequest.countDocuments({ ...openMatch, category: 'software' }),
      ITServiceRequest.countDocuments({ ...openMatch, category: 'security' }),
      ITServiceRequest.aggregate([
        { $match: visibilityFilter },
        { $group: { _id: '$category', count: { $sum: 1 } } }
      ]),
      ITServiceRequest.aggregate([
        { $match: visibilityFilter },
        { $group: { _id: { category: '$category', subcategory: '$subcategory' }, count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 8 }
      ]),
      ITServiceRequest.aggregate([
        { $match: visibilityFilter },
        { $group: { _id: '$department', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 8 }
      ]),
      ITServiceRequest.aggregate([
        { $match: { ...visibilityFilter, assetId: { $ne: null } } },
        { $group: { _id: '$assetId', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 5 },
        {
          $lookup: {
            from: 'itassets',
            localField: '_id',
            foreignField: '_id',
            as: 'asset'
          }
        },
        { $unwind: { path: '$asset', preserveNullAndEmptyArrays: true } },
        {
          $project: {
            _id: 1,
            count: 1,
            assetTag: '$asset.assetTag',
            name: '$asset.name',
            assetType: '$asset.assetType'
          }
        }
      ]),
      ITServiceRequest.aggregate([
        {
          $match: {
            ...visibilityFilter,
            completedDate: { $ne: null },
            requestDate: { $ne: null }
          }
        },
        {
          $project: {
            resolutionHours: {
              $divide: [{ $subtract: ['$completedDate', '$requestDate'] }, 3600000]
            }
          }
        },
        { $group: { _id: null, avgHours: { $avg: '$resolutionHours' } } }
      ]),
      ITAsset.countDocuments({ status: 'in_use' }),
      ITAsset.countDocuments({ status: 'in_stock' }),
      ITAsset.countDocuments({ status: 'maintenance' }),
      ITAsset.countDocuments({
        status: { $ne: 'disposed' },
        'warranty.endDate': { $gte: now, $lte: warrantyCutoff }
      }),
      ITAssetMaintenance.countDocuments({
        status: { $in: ['scheduled', 'in_progress'] }
      }),
      ITServiceRequest.find(visibilityFilter)
        .sort({ requestDate: -1 })
        .limit(8)
        .select('requestNo title category subcategory priority status approvalStatus slaDueAt requestDate isConfidential')
        .lean()
    ]);

    const avgResolutionHours =
      mttrAgg.length > 0 && Number.isFinite(mttrAgg[0].avgHours)
        ? Number(mttrAgg[0].avgHours.toFixed(1))
        : 0;

    return res.status(200).json({
      success: true,
      data: {
        summary: {
          openRequests,
          completedRequests,
          pendingApprovals,
          waitingRequests,
          slaBreachedOpen,
          outstandingSoftware,
          outstandingSecurity,
          avgResolutionHours,
          assetsInUse,
          assetsInStock,
          assetsInMaintenance,
          expiringWarranties,
          scheduledCheckups
        },
        breakdowns: {
          byCategory: byCategory.map((c) => ({ category: c._id, count: c.count })),
          topSubcategories: topSubcategories.map((s) => ({
            category: s._id.category,
            subcategory: s._id.subcategory,
            count: s.count
          })),
          byDepartment: byDepartment.map((d) => ({ department: d._id, count: d.count })),
          recurringAssets
        },
        recentRequests
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    List IT Audit Logs (security logs filtered to IT_SECURITY_ROLES)
 * @route   GET /api/it/audit-logs
 * @access  Private (IT_APPROVER_ROLES or IT_SECURITY_ROLES)
 */
export const getITAuditLogs = async (req, res) => {
  try {
    const { entityType, entityId, action, search, page = 1, limit = 40 } = req.query;
    const query = {};

    if (!canViewConfidentialIT(req.user)) {
      query.isSecuritySensitive = false;
    }
    if (entityType) query.entityType = entityType;
    if (entityId && isValidObjectId(entityId)) query.entityId = entityId;
    if (action) query.action = action;
    if (search && String(search).trim()) {
      const regex = new RegExp(escapeRegex(String(search).trim()), 'i');
      query.$or = [{ entityCode: regex }, { action: regex }, { summary: regex }];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 40));

    const [total, logs] = await Promise.all([
      ITAuditLog.countDocuments(query),
      ITAuditLog.find(query)
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .populate('actorId', 'email roles')
        .lean()
    ]);

    return res.status(200).json({
      success: true,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      data: logs
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
