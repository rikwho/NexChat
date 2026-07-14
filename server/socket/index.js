const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const registerMessageEvents = require('./messageEvents');
const registerPresenceEvents = require('./presenceEvents');
const registerCallEvents = require('./callEvents');

let io = null;

const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      credentials: true,
    },
    pingTimeout: 60000,
    pingInterval: 25000,
  });

  // ── Auth middleware ────────────────────────────────────────────────────────
  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Authentication required'));

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = decoded.id;
      next();
    } catch (err) {
      next(new Error('Invalid token'));
    }
  });

  // ── Connection ─────────────────────────────────────────────────────────────
  io.on('connection', async (socket) => {
    const userId = socket.userId;
    console.log(`🔌 Socket connected: ${userId}`);

    // Join personal room (for direct messages to this user)
    socket.join(userId);

    // Mark user online
    await User.findByIdAndUpdate(userId, { isOnline: true, status: 'online' });
    socket.broadcast.emit('user:online', { userId });

    // Register all event handlers
    registerPresenceEvents(io, socket);
    registerMessageEvents(io, socket);
    registerCallEvents(io, socket);

    // ── Disconnect ───────────────────────────────────────────────────────────
    socket.on('disconnect', async () => {
      console.log(`❌ Socket disconnected: ${userId}`);
      await User.findByIdAndUpdate(userId, {
        isOnline: false,
        status: 'offline',
        lastSeen: new Date(),
      });
      io.emit('user:offline', { userId, lastSeen: new Date() });
    });
  });

  console.log('📡 Socket.io initialized');
  return io;
};

const getIO = () => io;

module.exports = { initSocket, getIO };
