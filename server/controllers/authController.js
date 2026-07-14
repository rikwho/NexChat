const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { z } = require('zod');

// ─── Token Helpers ──────────────────────────────────────────────────────────
const signAccessToken = (userId) =>
  jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '15m',
  });

const signRefreshToken = (userId) =>
  jwt.sign({ id: userId }, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  });

const sendTokens = (res, user, statusCode = 200) => {
  const accessToken = signAccessToken(user._id);
  const refreshToken = signRefreshToken(user._id);

  // Set refresh token as httpOnly cookie
  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  });

  const userData = user.toJSON ? user.toJSON() : user;

  return res.status(statusCode).json({
    success: true,
    accessToken,
    user: {
      ...userData,
      avatar: user.getAvatarUrl ? user.getAvatarUrl() : userData.avatar,
    },
  });
};

// ─── Register ───────────────────────────────────────────────────────────────
const registerSchema = z.object({
  username: z.string().min(3).max(30).regex(/^[a-zA-Z0-9_]+$/),
  email: z.string().email(),
  password: z.string().min(6),
});

exports.register = async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ success: false, error: parsed.error.errors[0].message });
  }

  const { username, email, password } = parsed.data;

  const existingUser = await User.findOne({ $or: [{ email }, { username }] });
  if (existingUser) {
    const field = existingUser.email === email ? 'Email' : 'Username';
    return res.status(409).json({ success: false, error: `${field} already taken` });
  }

  const user = await User.create({ username, email, password, isVerified: true });
  sendTokens(res, user, 201);
};

// ─── Login ──────────────────────────────────────────────────────────────────
const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

exports.login = async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ success: false, error: 'Invalid input' });
  }

  const { email, password } = parsed.data;

  const user = await User.findOne({ email }).select('+password');
  if (!user) {
    return res.status(401).json({ success: false, error: 'Invalid credentials' });
  }

  if (user.oauthProvider && !user.password) {
    return res.status(401).json({
      success: false,
      error: `Please sign in with ${user.oauthProvider}`,
    });
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    return res.status(401).json({ success: false, error: 'Invalid credentials' });
  }

  sendTokens(res, user);
};

// ─── Refresh Access Token ────────────────────────────────────────────────────
exports.refresh = async (req, res) => {
  const token = req.cookies?.refreshToken || req.body?.refreshToken;
  if (!token) {
    return res.status(401).json({ success: false, error: 'No refresh token' });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
  } catch {
    return res.status(401).json({ success: false, error: 'Invalid or expired refresh token' });
  }

  const user = await User.findById(decoded.id);
  if (!user) {
    return res.status(401).json({ success: false, error: 'User not found' });
  }

  const accessToken = signAccessToken(user._id);
  res.json({ success: true, accessToken });
};

// ─── Logout ─────────────────────────────────────────────────────────────────
exports.logout = async (req, res) => {
  res.clearCookie('refreshToken');
  res.json({ success: true, message: 'Logged out successfully' });
};

// ─── Get Current User ───────────────────────────────────────────────────────
exports.getMe = async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) return res.status(404).json({ success: false, error: 'User not found' });

  res.json({
    success: true,
    user: {
      ...user.toJSON(),
      avatar: user.getAvatarUrl(),
    },
  });
};

// ─── Google OAuth Callback ───────────────────────────────────────────────────
exports.googleCallback = async (req, res) => {
  // req.user is set by Passport
  const user = req.user;
  const accessToken = signAccessToken(user._id);
  const refreshToken = signRefreshToken(user._id);

  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  // Redirect to frontend with token
  res.redirect(
    `${process.env.CLIENT_URL}/auth/callback?token=${accessToken}&userId=${user._id}`
  );
};
