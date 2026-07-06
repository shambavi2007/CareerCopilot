const jwt = require('jsonwebtoken');
const User = require('../models/User.model');
const asyncHandler = require('../utils/asyncHandler');
const { success, error } = require('../utils/apiResponse');

const signToken = (userId) =>
  jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

// POST /api/auth/register
const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return error(res, 'Name, email, and password are required.', 400);
  }
  if (password.length < 6) {
    return error(res, 'Password must be at least 6 characters.', 400);
  }

  const user = await User.create({ name, email, password });
  // TODO: send welcome email via email service

  const token = signToken(user._id);
  return success(res, { token, user }, 'Account created successfully.', 201);
});

// POST /api/auth/login
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return error(res, 'Email and password are required.', 400);
  }

  // Include password field for comparison (excluded by default via toJSON)
  const user = await User.findOne({ email }).select('+password');
  if (!user || !user.password) {
    return error(res, 'Invalid email or password.', 401);
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) return error(res, 'Invalid email or password.', 401);

  const token = signToken(user._id);
  // Strip password before returning
  const userObj = user.toJSON();
  return success(res, { token, user: userObj }, 'Login successful.');
});

// GET /api/auth/google — redirect to Google consent
const googleAuth = (req, res) => {
  const { google } = require('googleapis');
  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    'http://localhost:5000/api/auth/google/callback'
  );
  const url = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: ['profile', 'email'],
    prompt: 'consent',
  });
  res.redirect(url);
};

// GET /api/auth/google/callback — passport handles this, just issue JWT
const googleCallback = asyncHandler(async (req, res) => {
  if (!req.user) return error(res, 'Google authentication failed.', 401);

  const token = signToken(req.user._id);
  res.redirect(`${process.env.CLIENT_URL}/auth/callback?token=${token}`);
});

// GET /api/auth/me
const getMe = asyncHandler(async (req, res) => {
  return success(res, { user: req.user });
});

// POST /api/auth/logout
const logout = asyncHandler(async (req, res) => {
  // JWT is stateless; client discards token. Server-side: nothing to do.
  // TODO: implement token blacklist with Redis if needed
  return success(res, null, 'Logged out successfully.');
});

// PATCH /api/auth/me
const updateMe = asyncHandler(async (req, res) => {
  const ALLOWED = ['name', 'notifications'];
  const updates = {};
  ALLOWED.forEach(f => { if (req.body[f] !== undefined) updates[f] = req.body[f]; });
  const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true, runValidators: true });
  return success(res, { user }, 'Profile updated.');
});

// POST /api/auth/change-password
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) return error(res, 'currentPassword and newPassword are required.', 400);
  if (newPassword.length < 6) return error(res, 'New password must be at least 6 characters.', 400);

  const user = await User.findById(req.user._id).select('+password');
  if (!user.password) return error(res, 'Password change not available for Google OAuth accounts.', 400);

  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) return error(res, 'Current password is incorrect.', 401);

  user.password = newPassword;
  await user.save();
  return success(res, null, 'Password changed successfully.');
});

// GET /api/users/notification-settings
const getNotificationSettings = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('notifications');
  return success(res, { whatsapp: user?.notifications?.whatsapp ?? true });
});

// PUT /api/users/notification-settings
const updateNotificationSettings = asyncHandler(async (req, res) => {
  const { whatsapp } = req.body;
  if (typeof whatsapp !== 'boolean') {
    return error(res, 'whatsapp must be a boolean.', 400);
  }

  const user = await User.findByIdAndUpdate(
    req.user._id,
    { 'notifications.whatsapp': whatsapp },
    { new: true, runValidators: true }
  );

  return success(res, { success: true }, 'Notification settings updated.');
});

module.exports = { register, login, googleAuth, googleCallback, getMe, logout, updateMe, changePassword, getNotificationSettings, updateNotificationSettings };
