import mongoose from 'mongoose';

export const NOTIFICATION_CATEGORIES = [
  'system',
  'hr',
  'store',
  'purchaser',
  'frontdesk',
  'design',
  'creative',
  'production',
  'marketing',
  'it',
  'message',
  'reminder',
  'calendar',
  'note'
];

export const NOTIFICATION_PRIORITIES = ['low', 'normal', 'high', 'urgent'];

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Notification recipient is required'],
      index: true
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    category: {
      type: String,
      enum: NOTIFICATION_CATEGORIES,
      default: 'system',
      index: true
    },
    priority: {
      type: String,
      enum: NOTIFICATION_PRIORITIES,
      default: 'normal'
    },
    title: {
      type: String,
      required: [true, 'Notification title is required'],
      trim: true
    },
    message: {
      type: String,
      required: [true, 'Notification message is required'],
      trim: true
    },
    targetPath: {
      type: String,
      trim: true,
      default: '/communication/notifications'
    },
    linkedEntity: {
      entityType: { type: String, trim: true },
      entityId: { type: mongoose.Schema.Types.ObjectId }
    },
    channelsDelivered: {
      inApp: { type: Boolean, default: true },
      telegram: { type: Boolean, default: false },
      email: { type: Boolean, default: false }
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true
    },
    readAt: {
      type: Date,
      default: null
    },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 90 * 24 * 60 * 60 * 1000)
    }
  },
  {
    timestamps: true
  }
);

notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const Notification =
  mongoose.models.Notification ||
  mongoose.model('Notification', notificationSchema);

export default Notification;
