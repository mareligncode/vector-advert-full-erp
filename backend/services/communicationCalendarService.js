import CalendarEvent from '../models/CalendarEvent.js';
import Reminder from '../models/Reminder.js';
import Employee from '../models/Employee.js';
import FollowUp from '../models/FollowUp.js';
import SiteSurvey from '../models/SiteSurvey.js';
import LeaveRequest from '../models/LeaveRequest.js';
import Training from '../models/Training.js';
import FieldVisit from '../models/FieldVisit.js';
import CreativeProductDesign from '../models/CreativeProductDesign.js';
import ProcurementAssignment from '../models/ProcurementAssignment.js';
import MachineMaintenanceSchedule from '../models/MachineMaintenanceSchedule.js';
import SiteInstallation from '../models/SiteInstallation.js';
import Invoice from '../models/Invoice.js';
import ITServiceRequest from '../models/ITServiceRequest.js';
import ITAssetMaintenance from '../models/ITAssetMaintenance.js';
import { buildRequestVisibilityFilter, isITTeamMember } from './itService.js';
import {
  ROLES,
  EXECUTIVE_ROLES,
  HR_ADMIN_ROLES,
  MANAGEMENT_ROLES
} from '../constants/roles.js';
import { wakeReminderWorker } from '../utils/communicationEvents.js';

export const CALENDAR_SOURCE_META = {
  events: { color: '#00ced1', label: 'Meetings & Events', targetPath: '/communication/calendar' },
  reminders: { color: '#f59e0b', label: 'Reminders', targetPath: '/communication/reminders' },
  hr: { color: '#10b981', label: 'HR & Leave', targetPath: '/hr' },
  crm: { color: '#3b82f6', label: 'CRM & Follow-Ups', targetPath: '/front-desk' },
  operations: { color: '#8b5cf6', label: 'Operations & Deadlines', targetPath: '/creative' },
  finance: { color: '#ec4899', label: 'Invoices Due', targetPath: '/front-desk/invoices' }
};

export const parseCalendarRange = (startParam, endParam) => {
  const now = new Date();
  const defaultStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
  const defaultEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

  const start = startParam ? new Date(startParam) : defaultStart;
  const end = endParam ? new Date(endParam) : defaultEnd;

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    const err = new Error('Invalid start or end date range');
    err.statusCode = 400;
    throw err;
  }

  if (end < start) {
    const err = new Error('Calendar end date must be after start date');
    err.statusCode = 400;
    throw err;
  }

  return { start, end };
};

export const normalizeProjectedCalendarItem = ({
  id,
  source,
  category,
  title,
  description = '',
  startAt,
  endAt = null,
  allDay = false,
  status = 'scheduled',
  color,
  targetPath,
  editable = false,
  meta = {}
}) => {
  const fallback = CALENDAR_SOURCE_META[category] || CALENDAR_SOURCE_META.events;
  return {
    id: String(id),
    source,
    category,
    title,
    description,
    startAt: new Date(startAt).toISOString(),
    endAt: new Date(endAt || startAt).toISOString(),
    allDay: Boolean(allDay),
    status,
    color: color || fallback.color,
    targetPath: targetPath || fallback.targetPath,
    editable: Boolean(editable),
    meta
  };
};

const userHasAny = (user, roles) =>
  Array.isArray(user?.roles) && user.roles.some((r) => roles.includes(r));

/**
 * Sync the linked Reminder when a CalendarEvent specifies remindMinutesBefore.
 */
export const syncCalendarEventReminder = async (event, ownerId) => {
  if (!event || !ownerId) return null;

  const query = {
    owner: ownerId,
    'linkedEntity.entityType': 'CalendarEvent',
    'linkedEntity.entityId': event._id
  };

  if (event.remindMinutesBefore === null || event.remindMinutesBefore === undefined) {
    await Reminder.deleteMany({ ...query, status: { $in: ['pending', 'snoozed'] } });
    return null;
  }

  const leadMs = Math.max(0, Number(event.remindMinutesBefore)) * 60_000;
  const remindAt = new Date(new Date(event.startAt).getTime() - leadMs);

  const updated = await Reminder.findOneAndUpdate(
    query,
    {
      $set: {
        title: `${event.title}`,
        notes: event.location ? `Location: ${event.location}` : event.description || '',
        remindAt,
        dueAt: event.startAt,
        status: 'pending',
        notificationDispatched: false,
        linkedEntity: {
          entityType: 'CalendarEvent',
          entityId: event._id,
          label: event.title,
          targetPath: '/communication/calendar'
        }
      },
      $setOnInsert: {
        owner: ownerId,
        assignedBy: ownerId,
        priority: 'medium',
        channels: { inApp: true, telegram: true, email: false }
      }
    },
    { upsert: true, new: true }
  );

  wakeReminderWorker();
  return updated;
};

/**
 * Aggregate dedicated CalendarEvents and projected ERP module dates into one timeline.
 */
export const getUnifiedCalendarItems = async ({
  user,
  start,
  end,
  sources = null
}) => {
  const activeSources = new Set(
    Array.isArray(sources) && sources.length > 0
      ? sources
      : ['events', 'reminders', 'hr', 'crm', 'operations', 'finance']
  );

  const employee = await Employee.findOne({ user: user._id }).select('_id department').lean();
  const employeeId = employee?._id || null;
  const department = employee?.department || '';

  const isExecutiveOrMgmt = userHasAny(user, [...EXECUTIVE_ROLES, ...MANAGEMENT_ROLES]);
  const isHrAdmin = userHasAny(user, HR_ADMIN_ROLES);
  const isFrontDesk = userHasAny(user, [ROLES.FRONTDESK, ...EXECUTIVE_ROLES, ...MANAGEMENT_ROLES]);
  const isFinance = userHasAny(user, [ROLES.FINANCE, ...EXECUTIVE_ROLES, ROLES.FRONTDESK]);
  const isCreative = userHasAny(user, [ROLES.DESIGNER, ...EXECUTIVE_ROLES, ...MANAGEMENT_ROLES]);
  const isPurchasing = userHasAny(user, [ROLES.PURCHASING, ...EXECUTIVE_ROLES, ...MANAGEMENT_ROLES]);

  const tasks = [];

  // 1. Dedicated Calendar Events
  if (activeSources.has('events')) {
    const eventVisibilityOr = [
      { visibility: 'company' },
      { organizer: user._id },
      { 'participants.user': user._id }
    ];
    if (department) {
      eventVisibilityOr.push({ visibility: 'department', department });
    }

    tasks.push(
      CalendarEvent.find({
        startAt: { $lte: end },
        endAt: { $gte: start },
        $or: eventVisibilityOr
      })
        .populate('organizer', 'email roles')
        .populate('participants.user', 'email roles')
        .lean()
        .then((docs) =>
          docs.map((ev) =>
            normalizeProjectedCalendarItem({
              id: ev._id,
              source: 'CalendarEvent',
              category: 'events',
              title: ev.title,
              description: ev.description,
              startAt: ev.startAt,
              endAt: ev.endAt,
              allDay: ev.allDay,
              status: ev.eventType,
              color: ev.color || '#00ced1',
              targetPath: '/communication/calendar',
              editable: String(ev.organizer?._id || ev.organizer) === String(user._id),
              meta: {
                eventType: ev.eventType,
                visibility: ev.visibility,
                department: ev.department,
                location: ev.location,
                organizer: ev.organizer,
                participants: ev.participants,
                remindMinutesBefore: ev.remindMinutesBefore,
                linkedEntity: ev.linkedEntity,
                attachments: ev.attachments || []
              }
            })
          )
        )
    );
  }

  // 2. Personal Reminders
  if (activeSources.has('reminders')) {
    tasks.push(
      Reminder.find({
        owner: user._id,
        status: { $ne: 'cancelled' },
        remindAt: { $gte: start, $lte: end }
      })
        .lean()
        .then((docs) =>
          docs.map((rem) =>
            normalizeProjectedCalendarItem({
              id: `rem_${rem._id}`,
              source: 'Reminder',
              category: 'reminders',
              title: `⏰ ${rem.title}`,
              description: rem.notes,
              startAt: rem.remindAt,
              endAt: rem.dueAt || rem.remindAt,
              status: rem.status,
              targetPath: rem.linkedEntity?.targetPath || '/communication/reminders',
              meta: { reminderId: rem._id, priority: rem.priority }
            })
          )
        )
    );
  }

  // 3. HR Projections (Approved Leave, Trainings, Field Visits)
  if (activeSources.has('hr')) {
    const leaveFilter = {
      requestStatus: 'approved',
      startDate: { $lte: end },
      endDate: { $gte: start }
    };
    if (!isHrAdmin && !isExecutiveOrMgmt && employeeId) {
      leaveFilter.employee = employeeId;
    }
    if (isHrAdmin || isExecutiveOrMgmt || employeeId) {
      tasks.push(
        LeaveRequest.find(leaveFilter)
          .populate('employee', 'name employeeNumber department')
          .lean()
          .then((docs) =>
            docs.map((l) => {
              const empName = l.employee?.name
                ? `${l.employee.name.first} ${l.employee.name.last}`
                : 'Employee';
              return normalizeProjectedCalendarItem({
                id: `leave_${l._id}`,
                source: 'LeaveRequest',
                category: 'hr',
                title: `Leave: ${empName} (${l.leaveType})`,
                startAt: l.startDate,
                endAt: l.endDate,
                allDay: true,
                status: l.requestStatus,
                targetPath: '/hr/leave'
              });
            })
          )
      );
    }

    const fieldFilter = {
      visitDate: { $gte: start, $lte: end },
      visitStatus: { $ne: 'cancelled' }
    };
    if (!isHrAdmin && !isExecutiveOrMgmt && employeeId) {
      fieldFilter.$or = [{ leader: employeeId }, { employees: employeeId }];
    }
    if (isHrAdmin || isExecutiveOrMgmt || employeeId) {
      tasks.push(
        FieldVisit.find(fieldFilter)
          .lean()
          .then((docs) =>
            docs.map((fv) =>
              normalizeProjectedCalendarItem({
                id: `fv_${fv._id}`,
                source: 'FieldVisit',
                category: 'hr',
                title: `Field Visit: ${fv.visitPurpose}`,
                description: fv.visitAddress,
                startAt: fv.visitDate,
                endAt: fv.returnDate || fv.visitDate,
                status: fv.visitStatus,
                targetPath: '/hr/field-visits'
              })
            )
          )
      );
    }

    tasks.push(
      Training.find({
        startDate: { $lte: end },
        endDate: { $gte: start },
        status: { $ne: 'cancelled' }
      })
        .lean()
        .then((docs) =>
          docs.map((tr) =>
            normalizeProjectedCalendarItem({
              id: `tr_${tr._id}`,
              source: 'Training',
              category: 'hr',
              title: `Training: ${tr.title}`,
              startAt: tr.startDate,
              endAt: tr.endDate,
              allDay: true,
              status: tr.status,
              targetPath: '/hr/training'
            })
          )
        )
    );
  }

  // 4. CRM & Front Desk Projections (FollowUps, SiteSurveys)
  if (activeSources.has('crm') && (isFrontDesk || employeeId)) {
    const followUpFilter = {
      hasScheduledTask: true,
      'task.scheduledDateTime': { $gte: start, $lte: end }
    };
    if (!isFrontDesk && employeeId) {
      followUpFilter['task.assignedTo'] = employeeId;
    }

    tasks.push(
      FollowUp.find(followUpFilter)
        .lean()
        .then((docs) =>
          docs.map((fu) =>
            normalizeProjectedCalendarItem({
              id: `fu_${fu._id}`,
              source: 'FollowUp',
              category: 'crm',
              title: `Follow-Up: ${fu.task?.title || fu.followUpCode}`,
              description: fu.task?.instructions || '',
              startAt: fu.task.scheduledDateTime,
              endAt: fu.task.dueDateTime || fu.task.scheduledDateTime,
              status: fu.task?.status || 'scheduled',
              targetPath: '/front-desk/follow-ups'
            })
          )
        )
    );

    const surveyFilter = { scheduledDate: { $gte: start, $lte: end } };
    if (!isFrontDesk && employeeId) {
      surveyFilter.$or = [{ assignedSurveyor: employeeId }, { assistingCrew: employeeId }];
    }
    tasks.push(
      SiteSurvey.find(surveyFilter)
        .lean()
        .then((docs) =>
          docs.map((sv) =>
            normalizeProjectedCalendarItem({
              id: `sv_${sv._id}`,
              source: 'SiteSurvey',
              category: 'crm',
              title: `Site Survey: ${sv.surveyTitle}`,
              startAt: sv.scheduledDate,
              status: sv.status,
              targetPath: '/front-desk/site-surveys'
            })
          )
        )
    );
  }

  // 5. Operations Deadlines (Creative Design, Procurement, Maintenance, Installations)
  if (activeSources.has('operations')) {
    if (isCreative || employeeId) {
      const designFilter = { dueDate: { $gte: start, $lte: end } };
      if (!isCreative && employeeId) designFilter.assignedDesignerId = employeeId;
      tasks.push(
        CreativeProductDesign.find(designFilter)
          .lean()
          .then((docs) =>
            docs.map((d) =>
              normalizeProjectedCalendarItem({
                id: `cd_${d._id}`,
                source: 'CreativeProductDesign',
                category: 'operations',
                title: `Design Due: ${d.title}`,
                startAt: d.dueDate,
                allDay: true,
                status: d.status,
                targetPath: '/creative/designs'
              })
            )
          )
      );
    }

    if (isPurchasing || employeeId) {
      const procFilter = { dueDate: { $gte: start, $lte: end } };
      if (!isPurchasing && employeeId) procFilter.assignedTo = employeeId;
      tasks.push(
        ProcurementAssignment.find(procFilter)
          .lean()
          .then((docs) =>
            docs.map((pa) =>
              normalizeProjectedCalendarItem({
                id: `pa_${pa._id}`,
                source: 'ProcurementAssignment',
                category: 'operations',
                title: `Procurement Due: ${pa.assignmentCode || pa._id}`,
                startAt: pa.dueDate,
                allDay: true,
                status: pa.status,
                targetPath: '/purchaser/assignments'
              })
            )
          )
      );
    }

    if (isExecutiveOrMgmt || userHasAny(user, [ROLES.EMPLOYEE])) {
      tasks.push(
        MachineMaintenanceSchedule.find({ nextDueDate: { $gte: start, $lte: end } })
          .lean()
          .then((docs) =>
            docs.map((mm) =>
              normalizeProjectedCalendarItem({
                id: `mm_${mm._id}`,
                source: 'MachineMaintenanceSchedule',
                category: 'operations',
                title: `Maintenance: ${mm.scheduleTitle}`,
                startAt: mm.nextDueDate,
                allDay: true,
                status: mm.machineType,
                targetPath: '/machine/maintenance'
              })
            )
          )
      );

      const instFilter = { scheduledDate: { $gte: start, $lte: end } };
      if (!isExecutiveOrMgmt && employeeId) {
        instFilter.$or = [
          { 'logistics.assignedDriver': employeeId },
          { leadTechnician: employeeId }
        ];
      }
      tasks.push(
        SiteInstallation.find(instFilter)
          .lean()
          .then((docs) =>
            docs.map((si) =>
              normalizeProjectedCalendarItem({
                id: `si_${si._id}`,
                source: 'SiteInstallation',
                category: 'operations',
                title: `Installation: ${si.jobOrderNumber || si.installationCode}`,
                startAt: si.scheduledDate,
                status: si.status,
                targetPath: '/finishing/delivery'
              })
            )
          )
      );
    }

    // IT Service SLA Deadlines & Regular Asset Checkups
    const itVisibility = buildRequestVisibilityFilter(user);
    tasks.push(
      ITServiceRequest.find({
        ...itVisibility,
        slaDueAt: { $gte: start, $lte: end },
        status: { $nin: ['completed', 'verified', 'closed', 'rejected', 'cancelled'] }
      })
        .select('requestNo title category priority status slaDueAt isConfidential')
        .lean()
        .then((docs) =>
          docs.map((itReq) =>
            normalizeProjectedCalendarItem({
              id: `itreq_${itReq._id}`,
              source: 'ITServiceRequest',
              category: 'operations',
              title: `IT SLA: ${itReq.requestNo} — ${itReq.title}`,
              startAt: itReq.slaDueAt,
              status: itReq.status,
              targetPath: '/it/requests'
            })
          )
        )
    );

    if (isITTeamMember(user) || isExecutiveOrMgmt) {
      tasks.push(
        ITAssetMaintenance.find({
          nextCheckupDate: { $gte: start, $lte: end },
          status: { $ne: 'cancelled' }
        })
          .populate('assetId', 'assetTag name')
          .lean()
          .then((docs) =>
            docs.map((mnt) =>
              normalizeProjectedCalendarItem({
                id: `itmnt_${mnt._id}`,
                source: 'ITAssetMaintenance',
                category: 'operations',
                title: `IT Checkup: ${mnt.assetId?.assetTag || mnt.maintenanceNo} (${mnt.maintenanceType})`,
                description: mnt.summary,
                startAt: mnt.nextCheckupDate,
                allDay: true,
                status: mnt.status,
                targetPath: '/it/maintenance'
              })
            )
          )
      );
    }
  }

  // 6. Finance Invoice Due Dates
  if (activeSources.has('finance') && isFinance) {
    tasks.push(
      Invoice.find({
        dueDate: { $gte: start, $lte: end },
        outstandingBalance: { $gt: 0 },
        status: { $nin: ['cancelled', 'paid'] }
      })
        .lean()
        .then((docs) =>
          docs.map((inv) =>
            normalizeProjectedCalendarItem({
              id: `inv_${inv._id}`,
              source: 'Invoice',
              category: 'finance',
              title: `Invoice Due: ${inv.invoiceNumber || inv.invoiceCode || inv._id}`,
              startAt: inv.dueDate,
              allDay: true,
              status: inv.status,
              targetPath: '/front-desk/invoices'
            })
          )
        )
    );
  }

  const settled = await Promise.allSettled(tasks);
  const items = [];
  for (const res of settled) {
    if (res.status === 'fulfilled' && Array.isArray(res.value)) {
      items.push(...res.value);
    }
  }

  items.sort((a, b) => new Date(a.startAt) - new Date(b.startAt));
  return items;
};
