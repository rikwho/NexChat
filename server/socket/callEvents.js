const registerCallEvents = (io, socket) => {
  const userId = socket.userId;

  // ── Initiate call ──────────────────────────────────────────────────────────
  socket.on('call:initiate', ({ targetUserId, callType, offer }) => {
    // callType: 'audio' | 'video'
    io.to(targetUserId).emit('call:incoming', {
      from: userId,
      callType,
      offer,
    });
  });

  // ── Answer call ────────────────────────────────────────────────────────────
  socket.on('call:answer', ({ targetUserId, answer }) => {
    io.to(targetUserId).emit('call:answered', { from: userId, answer });
  });

  // ── ICE candidate exchange ─────────────────────────────────────────────────
  socket.on('call:ice-candidate', ({ targetUserId, candidate }) => {
    io.to(targetUserId).emit('call:ice-candidate', { from: userId, candidate });
  });

  // ── Reject call ────────────────────────────────────────────────────────────
  socket.on('call:reject', ({ targetUserId }) => {
    io.to(targetUserId).emit('call:rejected', { from: userId });
  });

  // ── End call ───────────────────────────────────────────────────────────────
  socket.on('call:end', ({ targetUserId }) => {
    io.to(targetUserId).emit('call:ended', { from: userId });
  });

  // ── Mute/unmute ────────────────────────────────────────────────────────────
  socket.on('call:toggle-audio', ({ targetUserId, muted }) => {
    io.to(targetUserId).emit('call:audio-toggled', { from: userId, muted });
  });

  socket.on('call:toggle-video', ({ targetUserId, enabled }) => {
    io.to(targetUserId).emit('call:video-toggled', { from: userId, enabled });
  });
};

module.exports = registerCallEvents;
