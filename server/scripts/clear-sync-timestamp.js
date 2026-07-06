require('dotenv').config();
const mongoose = require('mongoose');
const User     = require('../models/User.model');
const Email    = require('../models/Email.model');

mongoose.connect(process.env.MONGODB_URI).then(async () => {
  const user = await User.findOne({}).select('email gmail.lastSyncedAt');
  console.log('User:', user.email);
  console.log('Current lastSyncedAt:', user.gmail?.lastSyncedAt || 'already null');

  // Clear lastSyncedAt so next sync fetches ALL emails from the beginning
  await User.findByIdAndUpdate(user._id, { 'gmail.lastSyncedAt': null });
  console.log('✓ lastSyncedAt cleared — next sync will do a full history pull');

  // Also clear all stored email records so nothing is skipped as "already processed"
  const result = await Email.deleteMany({ userId: user._id });
  console.log(`✓ Cleared ${result.deletedCount} stale email records`);

  console.log('\nNow go to the dashboard and click "Sync Emails"');
  console.log('OR call: POST /api/gmail/sync with your JWT token');

  await mongoose.disconnect();
  process.exit(0);
}).catch(e => { console.error(e); process.exit(1); });
