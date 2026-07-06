require('dotenv').config();
const mongoose    = require('mongoose');
const Opportunity = require('../models/Opportunity.model');

mongoose.connect(process.env.MONGODB_URI).then(async () => {
  const dist = await Opportunity.aggregate([
    { $group: { _id: '$status', count: { $sum: 1 } } },
    { $sort:  { count: -1 } },
  ]);
  console.log('Status distribution:');
  dist.forEach(s => console.log(`  ${JSON.stringify(s._id)}: ${s.count}`));

  const total   = await Opportunity.countDocuments({});
  const visible = await Opportunity.countDocuments({ status: { $nin: ['Withdrawn', null] } });
  console.log(`\nTotal docs: ${total}`);
  console.log(`Visible in dashboard (not Withdrawn, not null): ${visible}`);
  await mongoose.disconnect();
  process.exit(0);
}).catch(e => { console.error(e); process.exit(1); });
