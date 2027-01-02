import mongoose from 'mongoose';

const calendarAttachmentSubSchema = new mongoose.Schema(
  {
    fileName: { type: String, trim: true },
    originalName: { type: String, trim: true },
    fileUrl: { type: String, required: true, trim: true },
    fileType: { type: String, trim: true },
    fileSize: { type: Number, min: 0 }
  },
  { _id: true }
);

const calendarParticipantSubSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    rsvpStatus: {
      type: String,
      enum: ['pending', 'accepted', 'declined'],
      default: 'pending'
    }
  },
  { _id: false }
);

const calendarEventSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Event title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters']
    },
    description: {
      type: String,
      trim: true,
      default: ''
    },
    eventType: {
      type: String,
      enum: ['meeting', 'deadline', 'holiday', 'training', 'site_visit', 'personal'],
      default: 'meeting',
      index: true
    },
    startAt: {
      type: Date,
      required: [true, 'Event start date/time is required'],
      index: true
    },
    endAt: {
      type: Date,
      required: [true, 'Event end date/time is required']
    },
    allDay: {
      type: Boolean,
      default: false
    },
    visibility: {
      type: String,
      enum: ['personal', 'participants', 'department', 'company'],
      default: 'participants',
      index: true
    },
    department: {
      type: String,
      trim: true,
      default: ''
    },
    location: {
      type: String,
      trim: true,
      default: ''
    },
    color: {
      type: String,
      trim: true,
      default: '#00ced1'
    },
    organizer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    participants: [calendarParticipantSubSchema],
    remindMinutesBefore: {
      type: Number,
      min: 0,
      default: null
    },
    linkedEntity: {
      entityType: { type: String, trim: true },
      entityId: { type: mongoose.Schema.Types.ObjectId },
      targetPath: { type: String, trim: true }
    },
    attachments: [calendarAttachmentSubSchema]
  },
  {
    timestamps: true
  }
);

calendarEventSchema.pre('validate', function () {
  if (this.startAt && this.endAt && this.endAt < this.startAt) {
    this.invalidate('endAt', 'Event endAt must be greater than or equal to startAt');
  }
});

calendarEventSchema.index({ startAt: 1, endAt: 1 });
calendarEventSchema.index({ organizer: 1, startAt: 1 });
calendarEventSchema.index({ 'participants.user': 1, startAt: 1 });

const CalendarEvent =
  mongoose.models.CalendarEvent ||
  mongoose.model('CalendarEvent', calendarEventSchema);

export default CalendarEvent;
