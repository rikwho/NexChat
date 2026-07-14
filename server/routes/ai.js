const express = require('express');
const router = express.Router();
const aiController = require('../controllers/aiController');
const protect = require('../middleware/auth');

router.use(protect);

router.post('/suggest-replies', aiController.suggestReplies);
router.get('/summarize/:conversationId', aiController.summarize);
router.post('/translate', aiController.translate);
router.post('/detect-toxic', aiController.detectToxic);
router.post('/review-code', aiController.reviewCode);

module.exports = router;
