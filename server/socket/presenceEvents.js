const User = require('../models/User');

const registerPresenceEvents = (io, socket) => {
  const userId = socket.userId;

  socket.on('status:set', async ({ status }) => {
    if (!['online', 'away', 'offline'].includes(status)) return;
    await User.findByIdAndUpdate(userId, { status });
    io.emit('user:status', { userId, status });
  });

  // Heartbeat to keep presence alive
  socket.on('presence:ping', () => {
    socket.emit('presence:pong', { timestamp: Date.now() });
  });
};

module.exports = registerPresenceEvents;
