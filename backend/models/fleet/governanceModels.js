import mongoose from 'mongoose';

const fleetApprovalRequestSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    module: { type: String, default: 'fleet', trim: true },
    referencemodel: { type: String, required: true, trim: true },
    referenceid: { type: mongoose.Schema.Types.ObjectId, required: true },
    approvaltype: { type: String, required: true, trim: true },
    requestedby: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    requestedat: { type: Date, default: Date.now },
    priority: { type: String, enum: ['low', 'normal', 'high', 'emergency'], default: 'normal' },
    currentapprover: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    approvalstatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'returned', 'cancelled'],
      default: 'pending'
    },
    approvalsteps: [
      {
        approver: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        role: { type: String, trim: true },
        status: { type: String, enum: ['pending', 'approved', 'rejected', 'returned'], default: 'pending' },
        comment: { type: String, trim: true },
        actiondate: { type: Date }
      }
    ],
    finalapprover: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    finalapprovaldate: { type: Date },
    finalcomment: { type: String, trim: true },
    completedat: { type: Date },
    cancelledby: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    cancellationreason: { type: String, trim: true },
    notes: { type: String, trim: true }
  },
  { timestamps: true, collection: 'fleet_approval_requests' }
);

const fleetReminderSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    remindertype: {
      type: String,
      enum: ['insurance', 'license', 'maintenance', 'rental', 'payment', 'trip', 'other'],
      default: 'other'
    },
    referencemodel: { type: String, trim: true },
    referenceid: { type: mongoose.Schema.Types.ObjectId, default: null },
    duedate: { type: Date, required: true },
    reminderdate: { type: Date },
    assignedto: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    priority: { type: String, enum: ['low', 'normal', 'high', 'emergency'], default: 'normal' },
    status: {
      type: String,
      enum: ['pending', 'sent', 'acknowledged', 'completed', 'dismissed'],
      default: 'pending'
    },
    notificationchannels: [{ type: String, trim: true }],
    repeatinterval: {
      type: String,
      enum: ['none', 'daily', 'weekly', 'monthly', 'yearly'],
      default: 'none'
    },
    nextreminderdate: { type: Date },
    lastsentat: { type: Date },
    acknowledgedby: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    acknowledgedat: { type: Date },
    completedby: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    completedat: { type: Date },
    notes: { type: String, trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true, collection: 'fleet_reminders' }
);

const fleetAuditLogSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    employee: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', default: null },
    module: { type: String, default: 'fleet', trim: true },
    referencemodel: { type: String, required: true, trim: true },
    referenceid: { type: mongoose.Schema.Types.ObjectId, default: null },
    action: { type: String, required: true, trim: true },
    previousvalues: { type: mongoose.Schema.Types.Mixed, default: null },
    newvalues: { type: mongoose.Schema.Types.Mixed, default: null },
    description: { type: String, trim: true },
    ipaddress: { type: String, trim: true },
    useragent: { type: String, trim: true },
    actiondate: { type: Date, default: Date.now }
  },
  { timestamps: true, collection: 'fleet_audit_logs' }
);

export const FleetApprovalRequest = mongoose.model('FleetApprovalRequest', fleetApprovalRequestSchema);
export const FleetReminder = mongoose.model('FleetReminder', fleetReminderSchema);
export const FleetAuditLog = mongoose.model('FleetAuditLog', fleetAuditLogSchema);
