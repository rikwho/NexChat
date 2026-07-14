const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const protect = require('../middleware/auth');
const { avatarUpload } = require('../middleware/upload');

router.use(protect); // all user routes require auth

router.get('/search', userController.searchUsers);
router.get('/online', userController.getOnlineUsers);
router.get('/:id', userController.getUserById);
router.patch('/me', userController.updateProfile);
router.patch('/me/avatar', avatarUpload.single('avatar'), userController.updateAvatar);
router.patch('/me/fcm-token', userController.updateFcmToken);
router.patch('/me/public-key', userController.updatePublicKey);

module.exports = router;
