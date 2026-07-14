const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: [true, 'Username is required'],
      unique: true,
      trim: true,
      minlength: 3,
      maxlength: 30,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      minlength: 6,
      select: false, // never return password in queries
    },
    avatar: {
      type: String,
      default: '',
    },
    avatarPublicId: String, // Cloudinary public_id for deletion
    bio: {
      type: String,
      maxlength: 200,
      default: '',
    },
    status: {
      type: String,
      enum: ['online', 'offline', 'away'],
      default: 'offline',
    },
    lastSeen: {
      type: Date,
      default: Date.now,
    },
    // E2EE
    publicKey: {
      type: String,
      default: '',
    },
    // Push notifications
    fcmToken: {
      type: String,
      default: '',
    },
    // OAuth
    googleId: String,
    oauthProvider: {
      type: String,
      enum: ['google', null],
      default: null,
    },
    // Account
    isVerified: {
      type: Boolean,
      default: false,
    },
    isOnline: {
      type: Boolean,
      default: false,
    },
    // Refresh tokens (store hashed)
    refreshTokens: [String],
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        delete ret.password;
        delete ret.refreshTokens;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Hash password before save
userSchema.pre('save', async function (next) {
  if (!this.isModified('password') || !this.password) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// Compare password method
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Generate avatar from username initials (fallback)
userSchema.methods.getAvatarUrl = function () {
  if (this.avatar) return this.avatar;
  const initials = this.username.slice(0, 2).toUpperCase();
  return `https://ui-avatars.com/api/?name=${initials}&background=6c63ff&color=fff&size=128`;
};

// Text index for search
userSchema.index({ username: 'text', email: 'text' });
userSchema.index({ email: 1 });
userSchema.index({ googleId: 1 });

const User = mongoose.model('User', userSchema);
module.exports = User;
