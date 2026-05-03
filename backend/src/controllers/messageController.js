const Message = require('../models/Message');
const Conversation = require('../models/Conversation');
const { MESSAGE_STATUS } = require('../models/Message');

const PAGE_SIZE = 30;

// GET /api/messages/:conversationId?page=1 — paginated message history
const getMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const page = Math.max(1, parseInt(req.query.page) || 1);

    // Verify user is a participant
    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: req.user._id,
    });

    if (!conversation) {
      return res.status(404).json({ message: 'Conversation not found.' });
    }

    const total = await Message.countDocuments({ conversationId });
    const messages = await Message.find({ conversationId })
      .sort({ createdAt: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .populate('senderId', 'username avatar');

    // Return in chronological order (oldest first)
    return res.status(200).json({
      messages: messages.reverse(),
      pagination: {
        page,
        pageSize: PAGE_SIZE,
        total,
        totalPages: Math.ceil(total / PAGE_SIZE),
        hasMore: page < Math.ceil(total / PAGE_SIZE),
      },
    });
  } catch (error) {
    if (error.kind === 'ObjectId') {
      return res.status(400).json({ message: 'Invalid conversation ID.' });
    }
    console.error('Get messages error:', error);
    return res.status(500).json({ message: 'Failed to fetch messages.' });
  }
};

// POST /api/messages — send a new message
const sendMessage = async (req, res) => {
  try {
    const { conversationId, content, receiverId } = req.body;

    if (!conversationId || !content || !receiverId) {
      return res.status(400).json({ message: 'conversationId, content, and receiverId are required.' });
    }

    if (!content.trim()) {
      return res.status(400).json({ message: 'Message content cannot be empty.' });
    }

    // Verify conversation and participant
    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: req.user._id,
    });

    if (!conversation) {
      return res.status(404).json({ message: 'Conversation not found.' });
    }

    const message = await Message.create({
      conversationId,
      senderId: req.user._id,
      receiverId,
      content: content.trim(),
      status: MESSAGE_STATUS.SENT,
    });

    // Update conversation's last message and activity
    conversation.lastMessage = message._id;
    conversation.lastActivity = new Date();
    await conversation.save();

    await message.populate('senderId', 'username avatar');

    // Emit real-time event to the receiver AND sender
    req.io.to(receiverId).to(req.user._id.toString()).emit('message:new', { message, conversationId });

    // Emit delivered status if receiver is online
    const receiverSockets = await req.io.in(receiverId).fetchSockets();
    if (receiverSockets.length > 0) {
      await Message.findByIdAndUpdate(message._id, { status: MESSAGE_STATUS.DELIVERED });
      message.status = MESSAGE_STATUS.DELIVERED;
      req.io.to(req.user._id.toString()).emit('message:status', {
        messageId: message._id,
        status: MESSAGE_STATUS.DELIVERED,
      });
    }

    return res.status(201).json({ message });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map((e) => e.message);
      return res.status(400).json({ message: messages.join('. ') });
    }
    console.error('Send message error:', error);
    return res.status(500).json({ message: 'Failed to send message.' });
  }
};

// PATCH /api/messages/read/:conversationId — mark all messages as read
const markAsRead = async (req, res) => {
  try {
    const { conversationId } = req.params;

    await Message.updateMany(
      {
        conversationId,
        receiverId: req.user._id,
        status: { $ne: MESSAGE_STATUS.READ },
      },
      { status: MESSAGE_STATUS.READ }
    );

    // Notify sender that messages are read
    req.io.to(conversationId).emit('message:read', {
      conversationId,
      readBy: req.user._id,
    });

    return res.status(200).json({ message: 'Messages marked as read.' });
  } catch (error) {
    console.error('Mark read error:', error);
    return res.status(500).json({ message: 'Failed to update message status.' });
  }
};

module.exports = { getMessages, sendMessage, markAsRead };
