const Conversation = require('../models/Conversation');
const User = require('../models/User');

// GET /api/conversations — get all conversations for the logged-in user
const getConversations = async (req, res) => {
  try {
    const conversations = await Conversation.find({
      participants: req.user._id,
    })
      .populate('participants', 'username email avatar isOnline lastSeen')
      .populate({
        path: 'lastMessage',
        select: 'content senderId status createdAt',
      })
      .sort({ lastActivity: -1 });

    return res.status(200).json({ conversations });
  } catch (error) {
    console.error('Get conversations error:', error);
    return res.status(500).json({ message: 'Failed to fetch conversations.' });
  }
};

// POST /api/conversations — create or find existing 1-to-1 conversation
const createOrGetConversation = async (req, res) => {
  try {
    const { recipientId } = req.body;

    if (!recipientId) {
      return res.status(400).json({ message: 'Recipient ID is required.' });
    }

    if (recipientId === req.user._id.toString()) {
      return res.status(400).json({ message: 'Cannot start a conversation with yourself.' });
    }

    const recipient = await User.findById(recipientId);
    if (!recipient) {
      return res.status(404).json({ message: 'Recipient not found.' });
    }

    // Check if conversation already exists between these two users
    let conversation = await Conversation.findOne({
      participants: { $all: [req.user._id, recipientId] },
    })
      .populate('participants', 'username email avatar isOnline lastSeen')
      .populate('lastMessage');

    if (!conversation) {
      conversation = await Conversation.create({
        participants: [req.user._id, recipientId],
      });

      conversation = await conversation.populate(
        'participants',
        'username email avatar isOnline lastSeen'
      );
    }

    return res.status(200).json({ conversation });
  } catch (error) {
    if (error.kind === 'ObjectId') {
      return res.status(400).json({ message: 'Invalid recipient ID.' });
    }
    console.error('Create conversation error:', error);
    return res.status(500).json({ message: 'Failed to create conversation.' });
  }
};

module.exports = { getConversations, createOrGetConversation };
