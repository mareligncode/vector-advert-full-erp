import mongoose from 'mongoose';

const messageAttachmentSubSchema = new mongoose.Schema(
  {
    fileName: { type: String, trim: true },
    originalName: { type: String, trim: true },
    fileUrl: { type: String, required: true, trim: true },
    fileType: { type: String, trim: true },
    fileSize: { type: Number, min: 0 }
  },
  { _id: true }
);

const messageSchema = new mongoose.Schema(
  {
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      required: [true, 'conversationId is required'],
      index: true
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Message sender is required'],
      index: true
    },
    body: {
      type: String,
      trim: true,
      default: ''
    },
    replyTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Message',
      default: null
    },
    mentions: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      }
    ],
    attachments: [messageAttachmentSubSchema],
    isDeleted: {
      type: Boolean,
      default: false
    },
    editedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

messageSchema.pre('validate', function () {
  const hasBody = Boolean(this.body && this.body.trim().length > 0);
  const hasAttachments = Array.isArray(this.attachments) && this.attachments.length > 0;
  if (!this.isDeleted && !hasBody && !hasAttachments) {
    this.invalidate('body', 'Message must contain text or at least one attachment');
  }
});

messageSchema.index({ conversationId: 1, createdAt: -1 });

const Message =
  mongoose.models.Message ||
  mongoose.model('Message', messageSchema);

export default Message;
