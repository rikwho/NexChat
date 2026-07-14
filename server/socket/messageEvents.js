const Message = require('../models/Message');
const Conversation = require('../models/Conversation');
const notificationService = require('../services/notificationService');

const registerMessageEvents = (io, socket) => {
  const userId = socket.userId;

  // ── Join conversation rooms ──────────────────────────────────────────────
  socket.on('conversation:join', (conversationId) => {
    socket.join(conversationId);
  });

  socket.on('conversation:leave', (conversationId) => {
    socket.leave(conversationId);
  });

  // ── Send message ──────────────────────────────────────────────────────────
  socket.on('message:send', async (data, ack) => {
    try {
      const { conversationId, content, type = 'text', replyTo, mentions,
              mediaUrl, mediaType, mediaSize, fileName, mediaThumbnail } = data;

      // Verify sender is a participant
      const conversation = await Conversation.findOne({
        _id: conversationId,
        'participants.user': userId,
      }).populate('participants.user', 'fcmToken username');

      if (!conversation) {
        return ack?.({ success: false, error: 'Access denied' });
      }

      const message = await Message.create({
        conversationId,
        sender: userId,
        content: content || '',
        type,
        replyTo,
        mentions,
        mediaUrl,
        mediaType,
        mediaSize,
        fileName,
        mediaThumbnail,
      });

      // Update conversation's last message + timestamp
      await Conversation.findByIdAndUpdate(conversationId, {
        lastMessage: message._id,
        updatedAt: new Date(),
      });

      // Populate and broadcast
      const populated = await Message.findById(message._id)
        .populate('sender', 'username avatar')
        .populate('replyTo', 'content sender type mediaUrl');

      io.to(conversationId).emit('message:new', populated);

      // Send push notifications to offline participants
      const offlineParticipants = conversation.participants.filter(
        (p) => p.user._id.toString() !== userId && p.user.fcmToken
      );

      for (const participant of offlineParticipants) {
        try {
          await notificationService.sendPush(participant.user.fcmToken, {
            title: conversation.name || 'New message',
            body: type === 'text' ? content : `Sent a ${type}`,
            data: { conversationId, messageId: message._id.toString() },
          });
        } catch {}
      }

      ack?.({ success: true, message: populated });
    } catch (err) {
      console.error('message:send error', err);
      ack?.({ success: false, error: err.message });
    }
  });

  // ── Typing indicators ─────────────────────────────────────────────────────
  socket.on('typing:start', ({ conversationId }) => {
    socket.to(conversationId).emit('typing:start', { userId, conversationId });
  });

  socket.on('typing:stop', ({ conversationId }) => {
    socket.to(conversationId).emit('typing:stop', { userId, conversationId });
  });

  // ── Read receipts ──────────────────────────────────────────────────────────
  socket.on('message:read', async ({ conversationId, messageId }) => {
    try {
      await Message.updateMany(
        {
          conversationId,
          sender: { $ne: userId },
          'readBy.user': { $ne: userId },
        },
        { $push: { readBy: { user: userId, readAt: new Date() } } }
      );

      await Conversation.updateOne(
        { _id: conversationId, 'participants.user': userId },
        { $set: { 'participants.$.lastRead': new Date() } }
      );

      socket.to(conversationId).emit('message:read', { userId, conversationId });
    } catch (err) {
      console.error('message:read error', err);
    }
  });

  // ── Edit message ───────────────────────────────────────────────────────────
  socket.on('message:edit', async ({ messageId, content }, ack) => {
    try {
      const message = await Message.findOne({ _id: messageId, sender: userId });
      if (!message) return ack?.({ success: false, error: 'Not found' });

      message.content = content;
      message.isEdited = true;
      message.editedAt = new Date();
      await message.save();

      io.to(message.conversationId.toString()).emit('message:edited', {
        messageId,
        content,
        editedAt: message.editedAt,
      });
      ack?.({ success: true });
    } catch (err) {
      ack?.({ success: false, error: err.message });
    }
  });

  // ── Delete message ─────────────────────────────────────────────────────────
  socket.on('message:delete', async ({ messageId }, ack) => {
    try {
      const message = await Message.findOne({ _id: messageId, sender: userId });
      if (!message) return ack?.({ success: false, error: 'Not found' });

      message.isDeleted = true;
      message.content = '';
      message.deletedAt = new Date();
      await message.save();

      io.to(message.conversationId.toString()).emit('message:deleted', { messageId });
      ack?.({ success: true });
    } catch (err) {
      ack?.({ success: false, error: err.message });
    }
  });

  // ── React to message ───────────────────────────────────────────────────────
  socket.on('message:react', async ({ messageId, emoji }) => {
    try {
      const message = await Message.findById(messageId);
      if (!message) return;

      // Toggle: remove existing reaction from this user, add new
      message.reactions = message.reactions.filter(
        (r) => r.user.toString() !== userId
      );
      if (emoji) message.reactions.push({ user: userId, emoji });
      await message.save();

      // Populate user info before emitting
      await message.populate('reactions.user', 'username');

      io.to(message.conversationId.toString()).emit('message:reaction', {
        messageId,
        reactions: message.reactions,
      });
    } catch (err) {
      console.error('message:react error', err);
    }
  });
};

module.exports = registerMessageEvents;
