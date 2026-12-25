import mongoose from 'mongoose';

const participantSubSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    role: {
      type: String,
      enum: ['member', 'admin'],
      default: 'member'
    },
    joinedAt: {
      type: Date,
      default: Date.now
    },
    lastReadAt: {
      type: Date,
      default: null
    },
    muted: {
      type: Boolean,
      default: false
    }
  },
  { _id: false }
);

const conversationSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['direct', 'group', 'entity_thread'],
      required: true,
      default: 'direct',
      index: true
    },
    title: {
      type: String,
      trim: true,
      default: ''
    },
    department: {
      type: String,
      trim: true,
      default: ''
    },
    participants: {
      type: [participantSubSchema],
      validate: {
        validator: (list) => Array.isArray(list) && list.length > 0,
        message: 'A conversation must have at least one participant'
      }
    },
    directKey: {
      type: String,
      trim: true
    },
    linkedEntity: {
      entityType: { type: String, trim: true },
      entityId: { type: mongoose.Schema.Types.ObjectId },
      label: { type: String, trim: true },
      targetPath: { type: String, trim: true }
    },
    lastMessage: {
      messageId: { type: mongoose.Schema.Types.ObjectId, ref: 'Message' },
      preview: { type: String, trim: true, default: '' },
      sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      sentAt: { type: Date, default: null }
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    }
  },
  {
    timestamps: true
  }
);

/**
 * Compute deterministic key for 1:1 direct conversations regardless of participant order.
 */
export const buildDirectConversationKey = (userIdA, userIdB) => {
  const [first, second] = [String(userIdA), String(userIdB)].sort();
  return `${first}_${second}`;
};

conversationSchema.index({ 'participants.user': 1, 'lastMessage.sentAt': -1 });
conversationSchema.index({ directKey: 1 }, { unique: true, sparse: true });

const Conversation =
  mongoose.models.Conversation ||
  mongoose.model('Conversation', conversationSchema);

export default Conversation;
