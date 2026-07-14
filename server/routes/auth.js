const express = require('express');
const router = express.Router();
const passport = require('passport');
const authController = require('../controllers/authController');
const protect = require('../middleware/auth');

// Local auth
router.post('/register', authController.register);
router.post('/login', authController.login);
router.post('/refresh', authController.refresh);
router.post('/logout', authController.logout);
router.get('/me', protect, authController.getMe);

// Google OAuth
router.get(
  '/google',
  passport.authenticate('google', { scope: ['profile', 'email'], session: false })
);
router.get(
  '/google/callback',
  passport.authenticate('google', { failureRedirect: `${process.env.CLIENT_URL}/login`, session: false }),
  authController.googleCallback
);

module.exports = router;
