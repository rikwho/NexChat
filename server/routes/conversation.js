const express = require('express');
const router = express.Router();
const conversationController = require('../controllers/conversationController');
const protect = require('../middleware/auth');

router.use(protect);

router.get('/', conversationController.getConversations);
router.post('/group', conversationController.createGroup);
router.get('/direct/:userId', conversationController.getOrCreateDirect);
router.post('/:id/participants', conversationController.addParticipant);
router.delete('/:id/leave', conversationController.leaveConversation);

module.exports = router;
