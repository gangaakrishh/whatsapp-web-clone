const express = require('express');
const { getAllUsers, getUserById } = require('../controllers/userController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect); // All user routes are protected

router.get('/', getAllUsers);
router.get('/:id', getUserById);

module.exports = router;
