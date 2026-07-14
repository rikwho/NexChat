const express = require('express');
const router = express.Router();
const messageController = require('../controllers/messageController');
const protect = require('../middleware/auth');

router.use(protect);

router.get('/search', messageController.searchMessages);
router.get('/:conversationId', messageController.getMessages);
router.post('/', messageController.sendMessage);
router.patch('/:id', messageController.editMessage);
router.delete('/:id', messageController.deleteMessage);
router.post('/:id/reactions', messageController.addReaction);
router.patch('/:id/pin', messageController.pinMessage);
router.post('/:conversationId/read', messageController.markAsRead);

module.exports = router;
