const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Map of userId → Set of socketIds (supports multiple tabs)
const onlineUsers = new Map();

const initSocket = (io) => {
  // Authenticate socket connections via JWT
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Authentication error: no token'));

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('_id username avatar');
      if (!user) return next(new Error('Authentication error: user not found'));

      socket.user = user;
      next();
    } catch {
      next(new Error('Authentication error: invalid token'));
    }
  });

  io.on('connection', async (socket) => {
    const userId = socket.user._id.toString();
    console.log(`Socket connected: ${socket.user.username} (${socket.id})`);

    // Join personal room (used to send targeted events)
    socket.join(userId);

    // Track online status
    if (!onlineUsers.has(userId)) onlineUsers.set(userId, new Set());
    onlineUsers.get(userId).add(socket.id);

    // Mark user online in DB and broadcast to all
    await User.findByIdAndUpdate(userId, { isOnline: true });
    io.emit('user:online', { userId, isOnline: true });

    // ─── Typing indicators ───────────────────────────────────────────
    socket.on('typing:start', ({ conversationId, recipientId }) => {
      socket.to(recipientId).emit('typing:start', { conversationId, userId });
    });

    socket.on('typing:stop', ({ conversationId, recipientId }) => {
      socket.to(recipientId).emit('typing:stop', { conversationId, userId });
    });

    // ─── Message delivered acknowledgment ─────────────────────────────
    socket.on('message:delivered', ({ messageId, senderId }) => {
      io.to(senderId).emit('message:status', { messageId, status: 'delivered' });
    });

    // ─── Message read acknowledgment ─────────────────────────────────
    socket.on('message:read', ({ conversationId, senderId }) => {
      io.to(senderId).emit('message:read', { conversationId });
    });

    // ─── Disconnect ───────────────────────────────────────────────────
    socket.on('disconnect', async () => {
      const sockets = onlineUsers.get(userId);
      if (sockets) {
        sockets.delete(socket.id);
        if (sockets.size === 0) {
          onlineUsers.delete(userId);
          const lastSeen = new Date();
          await User.findByIdAndUpdate(userId, { isOnline: false, lastSeen });
          io.emit('user:online', { userId, isOnline: false, lastSeen });
        }
      }
      console.log(`Socket disconnected: ${socket.user.username} (${socket.id})`);
    });
  });
};

module.exports = { initSocket, onlineUsers };
