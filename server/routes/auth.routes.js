const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const passport = require('../config/passport');
const { protect } = require('../middleware/auth.middleware');
const {
  register,
  login,
  googleAuth,
  googleCallback,
  getMe,
  logout,
  updateMe,
  changePassword,
  getNotificationSettings,
  updateNotificationSettings,
} = require('../controllers/auth.controller');

// Rate limit auth endpoints: 10 requests per 15 minutes
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { success: false, message: 'Too many attempts. Try again in 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

router.post('/register', authLimiter, register);
router.post('/login', authLimiter, login);

// Google OAuth — passport handles both initiation and callback
router.get('/google', passport.authenticate('google', { scope: ['profile', 'email'] }));
router.get(
  '/google/callback',
  passport.authenticate('google', { session: false, failureRedirect: `${process.env.CLIENT_URL}/login` }),
  googleCallback
);

router.get('/me', protect, getMe);
router.patch('/me', protect, updateMe);
router.post('/change-password', protect, changePassword);
router.post('/logout', protect, logout);

// Notification settings routes
router.get('/users/notification-settings', protect, getNotificationSettings);
router.put('/users/notification-settings', protect, updateNotificationSettings);

module.exports = router;
