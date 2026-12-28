import Employee from '../models/Employee.js';
import Evidence from '../models/Evidence.js';
import {
  Driver,
  FleetApprovalRequest,
  FleetAuditLog
} from '../models/fleet/index.js';
import { FLEET_ADMIN_ROLES, ROLES } from '../constants/roles.js';

export const getUserRoles = (user) => {
  if (!user) return [];
  return (Array.isArray(user.roles) ? user.roles : user.role ? [user.role] : []).map((r) =>
    String(r).toLowerCase().trim()
  );
};

export const isFleetAdmin = (user) => {
  const roles = getUserRoles(user);
  return roles.some((r) => FLEET_ADMIN_ROLES.includes(r));
};

export const isDriverUser = (user) => {
  const roles = getUserRoles(user);
  return roles.includes(ROLES.DRIVER);
};

export const generateFleetCode = async (Model, prefix) => {
  const last = await Model.findOne({ code: new RegExp(`^${prefix}-\\d+$`) })
    .sort({ createdAt: -1 })
    .select('code')
    .lean();
  let nextNum = 1;
  if (last?.code) {
    const parts = last.code.split('-');
    const parsed = parseInt(parts[1], 10);
    if (!Number.isNaN(parsed)) nextNum = parsed + 1;
  }
  let code = `${prefix}-${String(nextNum).padStart(4, '0')}`;
  while (await Model.exists({ code })) {
    nextNum += 1;
    code = `${prefix}-${String(nextNum).padStart(4, '0')}`;
  }
  return code;
};

export const getLinkedEmployee = async (userId) => {
  if (!userId) return null;
  return Employee.findOne({ user: userId }).lean();
};

export const getLinkedDriver = async (userId) => {
  if (!userId) return null;
  let driver = await Driver.findOne({ user: userId });
  if (driver) return driver;
  const emp = await Employee.findOne({ user: userId }).select('_id').lean();
  if (emp) {
    driver = await Driver.findOne({ employee: emp._id });
    if (driver && !driver.user) {
      driver.user = userId;
      await driver.save();
    }
  }
  return driver;
};

export const logFleetAudit = async ({
  req,
  referencemodel,
  referenceid = null,
  action,
  previousvalues = null,
  newvalues = null,
  description = ''
}) => {
  try {
    const emp = req.user?._id ? await Employee.findOne({ user: req.user._id }).select('_id').lean() : null;
    await FleetAuditLog.create({
      user: req.user?._id || null,
      employee: emp?._id || null,
      module: 'fleet',
      referencemodel,
      referenceid,
      action,
      previousvalues,
      newvalues,
      description,
      ipaddress: req.ip || req.headers?.['x-forwarded-for'] || '',
      useragent: req.headers?.['user-agent'] || '',
      actiondate: new Date()
    });
  } catch (err) {
    console.error('Fleet audit log error:', err.message);
  }
};

export const createFleetApproval = async ({
  referencemodel,
  referenceid,
  approvaltype,
  requestedby,
  priority = 'normal',
  notes = ''
}) => {
  const code = await generateFleetCode(FleetApprovalRequest, 'FAP');
  return FleetApprovalRequest.create({
    code,
    module: 'fleet',
    referencemodel,
    referenceid,
    approvaltype,
    requestedby,
    requestedat: new Date(),
    priority,
    approvalstatus: 'pending',
    notes
  });
};

export const pickFields = (body, allowed) => {
  const result = {};
  for (const key of allowed) {
    if (body[key] !== undefined) result[key] = body[key];
  }
  return result;
};

/**
 * Enrich an array of lean fleet records with attachment counts from the universal Evidence table.
 */
export const attachEvidenceCounts = async (entityType, rows = []) => {
  if (!entityType || !Array.isArray(rows) || rows.length === 0) return rows;
  try {
    const ids = rows.map((r) => r._id).filter(Boolean);
    const docs = await Evidence.find({ entityType, entityId: { $in: ids } })
      .select('entityId attachments.status')
      .lean();
    const map = new Map();
    for (const doc of docs) {
      const atts = doc.attachments || [];
      const pending = atts.filter((a) => a.status === 'pending').length;
      map.set(String(doc.entityId), { total: atts.length, pending });
    }
    return rows.map((r) => {
      const counts = map.get(String(r._id)) || { total: 0, pending: 0 };
      return {
        ...r,
        evidenceCount: counts.total,
        evidencePendingCount: counts.pending
      };
    });
  } catch (err) {
    console.error('attachEvidenceCounts error:', err.message);
    return rows;
  }
};
