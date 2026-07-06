/**
 * seed-demo.js
 *
 * Inserts 4 realistic sample opportunities for demonstration purposes.
 * Records are tagged with isDemo: true so they can be removed with remove-demo.js.
 *
 * Usage:  npm run seed-demo
 *
 * Rules:
 *  - Skips insertion if a demo record with the same userId + company + role already exists.
 *  - Never touches real Gmail-synced opportunities (isDemo is never set on those).
 *  - Attaches records to the FIRST user found in the database.
 *    For a multi-user setup, pass an email: EMAIL=user@example.com npm run seed-demo
 */

require('dotenv').config();
const mongoose    = require('mongoose');
const connectDB   = require('../config/db');
const Opportunity = require('../models/Opportunity.model');
const User        = require('../models/User.model');

// ─── Date helpers ──────────────────────────────────────────────────────────────
const daysFromNow = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
};

// Tomorrow at 10:00 AM local time
const tomorrowAt10 = () => {
  const d = daysFromNow(1);
  d.setHours(10, 0, 0, 0);
  return d;
};

// ─── Demo records ──────────────────────────────────────────────────────────────
const buildDemoRecords = (userId) => [
  {
    userId,
    company:       'PayPal',
    role:          'Software Engineering Intern',
    type:          'Internship',
    status:        'Interview',
    platform:      'LinkedIn',
    interviewDate: tomorrowAt10(),
    nextAction:    'Attend the technical interview.',
    isDemo:        true,
    urgent:        true,  // within 48h
  },
  {
    userId,
    company:    'Microsoft',
    role:       'Software Engineering Intern',
    type:       'Internship',
    status:     'Offer',
    platform:   'Company Portal',
    deadline:   daysFromNow(5),
    nextAction: 'Accept or decline the offer.',
    isDemo:     true,
  },
  {
    userId,
    company:    'Google',
    role:       'Software Engineering Intern',
    type:       'Internship',
    status:     'Opportunity',
    platform:   'Other',           // "Google Careers" → maps to Other (not in enum)
    deadline:   daysFromNow(10),
    nextAction: 'Submit your application.',
    isDemo:     true,
  },
  {
    userId,
    company:    'Amazon',
    role:       'SDE Intern',
    type:       'Internship',
    status:     'Rejected',
    platform:   'Other',           // "Amazon Jobs" → maps to Other
    nextAction: 'Better luck next time.',
    isDemo:     true,
  },
];

// ─── Main ──────────────────────────────────────────────────────────────────────
const run = async () => {
  await connectDB();

  // Find the target user
  const targetEmail = process.env.EMAIL;
  const user = targetEmail
    ? await User.findOne({ email: targetEmail })
    : await User.findOne({}).sort({ createdAt: 1 });

  if (!user) {
    console.error('No user found in database. Register or log in first.');
    process.exit(1);
  }

  console.log(`Seeding demo data for user: ${user.email} (${user._id})`);

  const records = buildDemoRecords(user._id);
  let inserted = 0;
  let skipped  = 0;

  for (const record of records) {
    const exists = await Opportunity.findOne({
      userId:  record.userId,
      company: record.company,
      role:    record.role,
      isDemo:  true,
    });

    if (exists) {
      console.log(`  SKIP (already exists): ${record.company} — ${record.role}`);
      skipped++;
      continue;
    }

    await Opportunity.create(record);
    console.log(`  INSERTED: ${record.company} — ${record.role} [${record.status}]`);
    inserted++;
  }

  console.log(`\nDone. Inserted: ${inserted} | Skipped: ${skipped}`);
  await mongoose.disconnect();
  process.exit(0);
};

run().catch(err => {
  console.error('seed-demo error:', err.message);
  process.exit(1);
});
