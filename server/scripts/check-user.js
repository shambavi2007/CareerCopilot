require('dotenv').config();
const mongoose = require('mongoose');
const User     = require('../models/User.model');
const Email    = require('../models/Email.model');

mongoose.connect(process.env.MONGODB_URI).then(async () => {
  const user = await User.findOne({}).select('email gmail.connected gmail.syncedEmail gmail.lastSyncedAt gmail.tokenExpiry').lean();
  console.log('User email       :', user.email);
  console.log('Gmail connected  :', user.gmail?.connected);
  console.log('Gmail synced as  :', user.gmail?.syncedEmail);
  console.log('lastSyncedAt     :', user.gmail?.lastSyncedAt || 'null (full sync will run)');
  console.log('tokenExpiry      :', user.gmail?.tokenExpiry);
  console.log('Token expired?   :', user.gmail?.tokenExpiry ? new Date(user.gmail.tokenExpiry) < new Date() : 'unknown');

  const emailCount = await Email.countDocuments({ userId: user._id });
  console.log('\nEmails in DB     :', emailCount);
  await mongoose.disconnect();
  process.exit(0);
}).catch(e => { console.error(e); process.exit(1); });
