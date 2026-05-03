const User = require('../models/User');

// GET /api/users — list all users except self (to start conversations)
const getAllUsers = async (req, res) => {
  try {
    const users = await User.find({ _id: { $ne: req.user._id } })
      .select('username email avatar isOnline lastSeen')
      .sort({ username: 1 });

    return res.status(200).json({ users });
  } catch (error) {
    console.error('Get users error:', error);
    return res.status(500).json({ message: 'Failed to fetch users.' });
  }
};

// GET /api/users/:id — get a single user by ID
const getUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select(
      'username email avatar isOnline lastSeen'
    );

    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    return res.status(200).json({ user });
  } catch (error) {
    if (error.kind === 'ObjectId') {
      return res.status(400).json({ message: 'Invalid user ID.' });
    }
    console.error('Get user error:', error);
    return res.status(500).json({ message: 'Failed to fetch user.' });
  }
};

module.exports = { getAllUsers, getUserById };
