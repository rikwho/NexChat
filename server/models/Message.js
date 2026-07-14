const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema(
  {
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
      index: true,
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    // Message types
    type: {
      type: String,
      enum: ['text', 'image', 'video', 'file', 'audio', 'system'],
      default: 'text',
    },
    // Text content (encrypted if E2EE enabled)
    content: {
      type: String,
      default: '',
    },
    // For E2EE — each participant gets their own encrypted copy
    encryptedContent: {
      type: Map,
      of: String, // userId -> encryptedPayload
    },
    isEncrypted: {
      type: Boolean,
      default: false,
    },
    // Media
    mediaUrl: String,
    mediaPublicId: String, // Cloudinary
    mediaType: String,     // MIME type
    mediaSize: Number,     // bytes
    fileName: String,      // original filename for files
    mediaThumbnail: String,

    // Read receipts
    readBy: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        readAt: { type: Date, default: Date.now },
      },
    ],
    // Emoji reactions
    reactions: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        emoji: String,
        createdAt: { type: Date, default: Date.now },
      },
    ],
    // Reply/thread
    replyTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Message',
    },
    // Mentions
    mentions: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    // State
    isEdited: { type: Boolean, default: false },
    editedAt: Date,
    isDeleted: { type: Boolean, default: false },
    deletedAt: Date,
    isPinned: { type: Boolean, default: false },
    isStarred: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    // AI
    isAiSuggestion: { type: Boolean, default: false },
    // Scheduled send
    scheduledFor: Date,
    isScheduled: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Text index for search
messageSchema.index({ content: 'text' });
messageSchema.index({ conversationId: 1, createdAt: -1 });
messageSchema.index({ sender: 1 });

const Message = mongoose.model('Message', messageSchema);
module.exports = Message;
