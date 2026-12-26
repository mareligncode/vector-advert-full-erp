import mongoose from 'mongoose';

const reminderSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Reminder owner is required'],
      index: true
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    title: {
      type: String,
      required: [true, 'Reminder title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters']
    },
    notes: {
      type: String,
      trim: true,
      default: ''
    },
    remindAt: {
      type: Date,
      required: [true, 'remindAt timestamp is required'],
      index: true
    },
    dueAt: {
      type: Date,
      default: null
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium'
    },
    status: {
      type: String,
      enum: ['pending', 'snoozed', 'completed', 'cancelled'],
      default: 'pending',
      index: true
    },
    snoozedUntil: {
      type: Date,
      default: null
    },
    completedAt: {
      type: Date,
      default: null
    },
    recurrence: {
      type: String,
      enum: ['none', 'daily', 'weekly', 'monthly'],
      default: 'none'
    },
    channels: {
      inApp: { type: Boolean, default: true },
      telegram: { type: Boolean, default: true },
      email: { type: Boolean, default: false }
    },
    notificationDispatched: {
      type: Boolean,
      default: false,
      index: true
    },
    dispatchedAt: {
      type: Date,
      default: null
    },
    linkedEntity: {
      entityType: { type: String, trim: true },
      entityId: { type: mongoose.Schema.Types.ObjectId },
      label: { type: String, trim: true },
      targetPath: { type: String, trim: true }
    }
  },
  {
    timestamps: true
  }
);

reminderSchema.index({ status: 1, notificationDispatched: 1, remindAt: 1 });
reminderSchema.index({ owner: 1, status: 1, remindAt: 1 });

const Reminder =
  mongoose.models.Reminder ||
  mongoose.model('Reminder', reminderSchema);

export default Reminder;
