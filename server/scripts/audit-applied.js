require('dotenv').config();
const mongoose    = require('mongoose');
const Email       = require('../models/Email.model');
const Opportunity = require('../models/Opportunity.model');

mongoose.connect(process.env.MONGODB_URI).then(async () => {
  // Before counts
  const statusDist = await Opportunity.aggregate([
    { $group: { _id: '$status', count: { $sum: 1 } } },
    { $sort: { count: -1 } },
  ]);
  console.log('=== BEFORE: Opportunity status distribution ===');
  statusDist.forEach(s => console.log(`  ${String(s._id).padEnd(15)}: ${s.count}`));

  console.log('\n=== CONFIRMATION emails (will become Applied) ===');
  const confirmEmails = await Email.find({ classification: 'confirmation' })
    .select('subject snippet extracted.matchedRule')
    .lean();
  confirmEmails.forEach((e, i) => {
    console.log(`  [${i+1}] "${e.subject}"`);
    console.log(`       snippet    : ${(e.snippet || '').slice(0, 120)}`);
    console.log(`       matchedRule: ${e.extracted?.matchedRule || '—'}`);
  });

  await mongoose.disconnect();
  process.exit(0);
}).catch(err => { console.error(err); process.exit(1); });
