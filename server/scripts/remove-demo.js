/**
 * remove-demo.js
 *
 * Deletes all Opportunity records where isDemo: true.
 * Safe to run at any time — never touches real Gmail-synced data.
 *
 * Usage:  npm run remove-demo
 */

require('dotenv').config();
const mongoose    = require('mongoose');
const connectDB   = require('../config/db');
const Opportunity = require('../models/Opportunity.model');

const run = async () => {
  await connectDB();

  // Preview what will be deleted
  const toDelete = await Opportunity.find({ isDemo: true })
    .select('company role status userId')
    .lean();

  if (toDelete.length === 0) {
    console.log('No demo records found — nothing to remove.');
    await mongoose.disconnect();
    process.exit(0);
  }

  console.log(`Found ${toDelete.length} demo record(s) to remove:`);
  toDelete.forEach(o => {
    console.log(`  • ${o.company} — ${o.role} [${o.status}]  userId=${o.userId}`);
  });

  const result = await Opportunity.deleteMany({ isDemo: true });
  console.log(`\nDeleted ${result.deletedCount} demo record(s).`);

  await mongoose.disconnect();
  process.exit(0);
};

run().catch(err => {
  console.error('remove-demo error:', err.message);
  process.exit(1);
});
