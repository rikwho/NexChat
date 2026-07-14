const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const User = require('../models/User');

// ─── Get all conversations for current user ───────────────────────────────────
exports.getConversations = async (req, res) => {
  const conversations = await Conversation.find({
    'participants.user': req.user.id,
    isActive: true,
  })
    .populate('participants.user', 'username avatar status lastSeen isOnline')
    .populate({
      path: 'lastMessage',
      populate: { path: 'sender', select: 'username' },
    })
    .sort({ updatedAt: -1 });

  // Add unread count for each conversation
  const result = await Promise.all(
    conversations.map(async (conv) => {
      const myParticipant = conv.participants.find(
        (p) => p.user._id.toString() === req.user.id
      );

      let unreadCount = 0;
      if (myParticipant?.lastRead) {
        unreadCount = await Message.countDocuments({
          conversationId: conv._id,
          createdAt: { $gt: myParticipant.lastRead },
          sender: { $ne: req.user.id },
          isDeleted: false,
        });
      } else {
        unreadCount = await Message.countDocuments({
          conversationId: conv._id,
          sender: { $ne: req.user.id },
          isDeleted: false,
        });
      }

      const obj = conv.toObject();
      // Patch avatar for each participant
      obj.participants = obj.participants.map((p) => ({
        ...p,
        user: {
          ...p.user,
          avatar:
            p.user.avatar ||
            `https://ui-avatars.com/api/?name=${p.user.username?.slice(0, 2).toUpperCase()}&background=6c63ff&color=fff&size=128`,
        },
      }));

      return { ...obj, unreadCount };
    })
  );

  res.json({ success: true, conversations: result });
};

// ─── Get or create direct conversation ───────────────────────────────────────
exports.getOrCreateDirect = async (req, res) => {
  const { userId } = req.params;

  if (userId === req.user.id) {
    return res.status(400).json({ success: false, error: 'Cannot chat with yourself' });
  }

  const otherUser = await User.findById(userId);
  if (!otherUser) return res.status(404).json({ success: false, error: 'User not found' });

  // Build unique key
  const ids = [req.user.id, userId].sort().join('_');
  const uniqueKey = `direct_${ids}`;

  let conversation = await Conversation.findOne({ uniqueKey })
    .populate('participants.user', 'username avatar status lastSeen isOnline')
    .populate('lastMessage');

  if (!conversation) {
    conversation = await Conversation.create({
      type: 'direct',
      participants: [
        { user: req.user.id, role: 'member' },
        { user: userId, role: 'member' },
      ],
    });

    conversation = await Conversation.findById(conversation._id)
      .populate('participants.user', 'username avatar status lastSeen isOnline')
      .populate('lastMessage');
  }

  res.json({ success: true, conversation });
};

// ─── Create group conversation ────────────────────────────────────────────────
exports.createGroup = async (req, res) => {
  const { name, participantIds, description } = req.body;

  if (!name || name.trim().length < 1) {
    return res.status(400).json({ success: false, error: 'Group name required' });
  }

  const uniqueParticipants = [...new Set([req.user.id, ...(participantIds || [])])];
  if (uniqueParticipants.length < 2) {
    return res.status(400).json({ success: false, error: 'Need at least 2 participants' });
  }

  const participants = uniqueParticipants.map((uid) => ({
    user: uid,
    role: uid === req.user.id ? 'admin' : 'member',
  }));

  const conversation = await Conversation.create({
    type: 'group',
    name: name.trim(),
    description,
    participants,
  });

  const populated = await Conversation.findById(conversation._id).populate(
    'participants.user',
    'username avatar status'
  );

  res.status(201).json({ success: true, conversation: populated });
};

// ─── Add participant to group ─────────────────────────────────────────────────
exports.addParticipant = async (req, res) => {
  const { id } = req.params;
  const { userId } = req.body;

  const conversation = await Conversation.findById(id);
  if (!conversation || conversation.type !== 'group') {
    return res.status(404).json({ success: false, error: 'Group not found' });
  }

  const isAdmin = conversation.participants.some(
    (p) => p.user.toString() === req.user.id && p.role === 'admin'
  );
  if (!isAdmin) return res.status(403).json({ success: false, error: 'Only admins can add members' });

  const alreadyIn = conversation.participants.some((p) => p.user.toString() === userId);
  if (alreadyIn) return res.status(409).json({ success: false, error: 'User already in group' });

  conversation.participants.push({ user: userId, role: 'member' });
  await conversation.save();

  res.json({ success: true, message: 'Participant added' });
};

// ─── Leave conversation ───────────────────────────────────────────────────────
exports.leaveConversation = async (req, res) => {
  const conversation = await Conversation.findById(req.params.id);
  if (!conversation) return res.status(404).json({ success: false, error: 'Not found' });

  conversation.participants = conversation.participants.filter(
    (p) => p.user.toString() !== req.user.id
  );

  if (conversation.participants.length === 0) {
    conversation.isActive = false;
  }

  await conversation.save();
  res.json({ success: true, message: 'Left conversation' });
};
