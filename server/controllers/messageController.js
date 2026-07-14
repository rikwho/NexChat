const Message = require('../models/Message');
const Conversation = require('../models/Conversation');
const { getIO } = require('../socket');

// ─── Get messages (paginated) ─────────────────────────────────────────────────
exports.getMessages = async (req, res) => {
  const { conversationId } = req.params;
  const { cursor, limit = 30 } = req.query;

  // Verify user is participant
  const conversation = await Conversation.findOne({
    _id: conversationId,
    'participants.user': req.user.id,
  });
  if (!conversation) return res.status(403).json({ success: false, error: 'Access denied' });

  const query = {
    conversationId,
    isDeleted: false,
    isScheduled: false,
  };

  if (cursor) {
    query.createdAt = { $lt: new Date(cursor) };
  }

  const messages = await Message.find(query)
    .populate('sender', 'username avatar')
    .populate('replyTo', 'content sender type')
    .populate('reactions.user', 'username')
    .sort({ createdAt: -1 })
    .limit(Number(limit));

  // Mark as read
  const unreadIds = messages
    .filter((m) => m.sender._id.toString() !== req.user.id)
    .filter((m) => !m.readBy.some((r) => r.user.toString() === req.user.id))
    .map((m) => m._id);

  if (unreadIds.length > 0) {
    await Message.updateMany(
      { _id: { $in: unreadIds } },
      { $push: { readBy: { user: req.user.id, readAt: new Date() } } }
    );
  }

  res.json({
    success: true,
    messages: messages.reverse(), // oldest first
    hasMore: messages.length === Number(limit),
    nextCursor: messages.length > 0 ? messages[0].createdAt : null,
  });
};

// ─── Send message (REST fallback) ────────────────────────────────────────────
exports.sendMessage = async (req, res) => {
  const { conversationId, content, type, replyTo, mentions } = req.body;

  const conversation = await Conversation.findOne({
    _id: conversationId,
    'participants.user': req.user.id,
  });
  if (!conversation) return res.status(403).json({ success: false, error: 'Access denied' });

  const message = await Message.create({
    conversationId,
    sender: req.user.id,
    content,
    type: type || 'text',
    replyTo,
    mentions,
  });

  await Conversation.findByIdAndUpdate(conversationId, {
    lastMessage: message._id,
    updatedAt: new Date(),
  });

  const populated = await Message.findById(message._id)
    .populate('sender', 'username avatar')
    .populate('replyTo', 'content sender type');

  // Emit via socket
  const io = getIO();
  if (io) {
    io.to(conversationId).emit('message:new', populated);
  }

  res.status(201).json({ success: true, message: populated });
};

// ─── Edit message ─────────────────────────────────────────────────────────────
exports.editMessage = async (req, res) => {
  const message = await Message.findOne({ _id: req.params.id, sender: req.user.id });
  if (!message) return res.status(404).json({ success: false, error: 'Message not found' });

  const { content } = req.body;
  message.content = content;
  message.isEdited = true;
  message.editedAt = new Date();
  await message.save();

  const io = getIO();
  if (io) io.to(message.conversationId.toString()).emit('message:edited', message);

  res.json({ success: true, message });
};

// ─── Delete message ───────────────────────────────────────────────────────────
exports.deleteMessage = async (req, res) => {
  const message = await Message.findOne({ _id: req.params.id, sender: req.user.id });
  if (!message) return res.status(404).json({ success: false, error: 'Message not found' });

  message.isDeleted = true;
  message.deletedAt = new Date();
  message.content = '';
  await message.save();

  const io = getIO();
  if (io) {
    io.to(message.conversationId.toString()).emit('message:deleted', { messageId: message._id });
  }

  res.json({ success: true });
};

// ─── Add reaction ─────────────────────────────────────────────────────────────
exports.addReaction = async (req, res) => {
  const { emoji } = req.body;
  const message = await Message.findById(req.params.id);
  if (!message) return res.status(404).json({ success: false, error: 'Not found' });

  // Remove existing reaction from this user
  message.reactions = message.reactions.filter(
    (r) => r.user.toString() !== req.user.id
  );

  // Add new (if not removing)
  if (emoji) {
    message.reactions.push({ user: req.user.id, emoji });
  }

  await message.save();
  await message.populate('reactions.user', 'username');

  const io = getIO();
  if (io) {
    io.to(message.conversationId.toString()).emit('message:reaction', {
      messageId: message._id,
      reactions: message.reactions,
    });
  }

  res.json({ success: true, reactions: message.reactions });
};

// ─── Pin message ──────────────────────────────────────────────────────────────
exports.pinMessage = async (req, res) => {
  const message = await Message.findById(req.params.id);
  if (!message) return res.status(404).json({ success: false, error: 'Not found' });

  message.isPinned = !message.isPinned;
  await message.save();

  // Update conversation pinned list
  const update = message.isPinned
    ? { $addToSet: { pinnedMessages: message._id } }
    : { $pull: { pinnedMessages: message._id } };
  await Conversation.findByIdAndUpdate(message.conversationId, update);

  res.json({ success: true, isPinned: message.isPinned });
};

// ─── Search messages ──────────────────────────────────────────────────────────
exports.searchMessages = async (req, res) => {
  const { q, conversationId } = req.query;
  if (!q) return res.status(400).json({ success: false, error: 'Query required' });

  const query = {
    content: { $regex: q, $options: 'i' },
    isDeleted: false,
  };

  if (conversationId) query.conversationId = conversationId;

  const messages = await Message.find(query)
    .populate('sender', 'username avatar')
    .limit(50)
    .sort({ createdAt: -1 });

  res.json({ success: true, messages });
};

// ─── Mark conversation as read ────────────────────────────────────────────────
exports.markAsRead = async (req, res) => {
  const { conversationId } = req.params;

  await Conversation.updateOne(
    { _id: conversationId, 'participants.user': req.user.id },
    { $set: { 'participants.$.lastRead': new Date() } }
  );

  res.json({ success: true });
};
