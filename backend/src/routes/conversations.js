const express = require('express');
const { getConversations, createOrGetConversation } = require('../controllers/conversationController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', getConversations);
router.post('/', createOrGetConversation);

module.exports = router;
