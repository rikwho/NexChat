const User = require('../models/User');
const cloudinaryService = require('../services/cloudinaryService');

// ─── Get user by ID ──────────────────────────────────────────────────────────
exports.getUserById = async (req, res) => {
  const user = await User.findById(req.params.id).select('-refreshTokens');
  if (!user) return res.status(404).json({ success: false, error: 'User not found' });

  res.json({
    success: true,
    user: { ...user.toJSON(), avatar: user.getAvatarUrl() },
  });
};

// ─── Search users ────────────────────────────────────────────────────────────
exports.searchUsers = async (req, res) => {
  const { q } = req.query;
  if (!q || q.trim().length < 2) {
    return res.status(400).json({ success: false, error: 'Query must be at least 2 characters' });
  }

  const users = await User.find({
    $or: [
      { username: { $regex: q, $options: 'i' } },
      { email: { $regex: q, $options: 'i' } },
    ],
    _id: { $ne: req.user.id }, // exclude self
  })
    .select('username email avatar bio status lastSeen')
    .limit(20);

  const result = users.map((u) => ({
    ...u.toJSON(),
    avatar: u.getAvatarUrl(),
  }));

  res.json({ success: true, users: result });
};

// ─── Update profile ──────────────────────────────────────────────────────────
exports.updateProfile = async (req, res) => {
  const { username, bio } = req.body;
  const update = {};

  if (username) {
    const exists = await User.findOne({ username, _id: { $ne: req.user.id } });
    if (exists) return res.status(409).json({ success: false, error: 'Username taken' });
    update.username = username;
  }
  if (bio !== undefined) update.bio = bio;

  const user = await User.findByIdAndUpdate(req.user.id, update, { new: true });
  res.json({ success: true, user: { ...user.toJSON(), avatar: user.getAvatarUrl() } });
};

// ─── Update avatar ───────────────────────────────────────────────────────────
exports.updateAvatar = async (req, res) => {
  if (!req.file) return res.status(400).json({ success: false, error: 'No file provided' });

  const user = await User.findById(req.user.id);

  // Delete old avatar from Cloudinary
  if (user.avatarPublicId) {
    await cloudinaryService.deleteFile(user.avatarPublicId);
  }

  user.avatar = req.file.path;
  user.avatarPublicId = req.file.filename;
  await user.save();

  res.json({ success: true, avatar: user.avatar });
};

// ─── Update FCM token (for push notifications) ───────────────────────────────
exports.updateFcmToken = async (req, res) => {
  const { fcmToken } = req.body;
  await User.findByIdAndUpdate(req.user.id, { fcmToken });
  res.json({ success: true });
};

// ─── Update public key (for E2EE) ────────────────────────────────────────────
exports.updatePublicKey = async (req, res) => {
  const { publicKey } = req.body;
  if (!publicKey) return res.status(400).json({ success: false, error: 'publicKey required' });
  await User.findByIdAndUpdate(req.user.id, { publicKey });
  res.json({ success: true });
};

// ─── Get online users ────────────────────────────────────────────────────────
exports.getOnlineUsers = async (req, res) => {
  const users = await User.find({ isOnline: true, _id: { $ne: req.user.id } })
    .select('username avatar status')
    .limit(50);

  res.json({
    success: true,
    users: users.map((u) => ({ ...u.toJSON(), avatar: u.getAvatarUrl() })),
  });
};
