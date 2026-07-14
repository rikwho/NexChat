const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema(
  {
    // 'direct' = 1-on-1, 'group' = group chat
    type: {
      type: String,
      enum: ['direct', 'group'],
      required: true,
    },
    // Group only fields
    name: {
      type: String,
      trim: true,
      maxlength: 50,
    },
    groupAvatar: String,
    description: {
      type: String,
      maxlength: 200,
    },
    // All participants
    participants: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        role: { type: String, enum: ['admin', 'member'], default: 'member' },
        joinedAt: { type: Date, default: Date.now },
        // Last message user has read in this conversation
        lastRead: { type: mongoose.Schema.Types.ObjectId, ref: 'Message' },
        // Muted until date (null = not muted)
        mutedUntil: Date,
      },
    ],
    // Latest message snapshot for sidebar preview
    lastMessage: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Message',
    },
    // Pinned messages
    pinnedMessages: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Message' }],
    // For direct chats — quick lookup by sorted user pair
    uniqueKey: {
      type: String,
      sparse: true,
      unique: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

// Create unique key for direct conversations (sorted user IDs)
conversationSchema.pre('save', function (next) {
  if (this.type === 'direct' && this.participants.length === 2) {
    const ids = this.participants
      .map((p) => p.user.toString())
      .sort()
      .join('_');
    this.uniqueKey = `direct_${ids}`;
  }
  next();
});

conversationSchema.index({ 'participants.user': 1 });
conversationSchema.index({ uniqueKey: 1 });
conversationSchema.index({ updatedAt: -1 });

const Conversation = mongoose.model('Conversation', conversationSchema);
module.exports = Conversation;
