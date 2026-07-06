require('dotenv').config();
const mongoose    = require('mongoose');
const Opportunity = require('../models/Opportunity.model');

const line = (ch) => console.log((ch || '─').repeat(60));

mongoose.connect(process.env.MONGODB_URI).then(async () => {
  const now   = new Date();
  const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const opps = await Opportunity.find({
    $or: [
      { deadline:       { $exists: true, $ne: null } },
      { assessmentDate: { $exists: true, $ne: null } },
      { interviewDate:  { $exists: true, $ne: null } },
    ],
  })
    .select('company role status deadline assessmentDate interviewDate')
    .lean();

  // Sort by earliest non-null date ascending
  opps.sort((a, b) => {
    const earliest = (o) => Math.min(
      ...[o.deadline, o.assessmentDate, o.interviewDate]
        .filter(Boolean)
        .map(d => new Date(d).getTime())
    );
    return earliest(a) - earliest(b);
  });

  line('=');
  console.log('OPPORTUNITIES WITH DATE FIELDS');
  console.log('Current time :', now.toLocaleString('en-IN'));
  console.log('24h horizon  :', in24h.toLocaleString('en-IN'));
  line('=');
  console.log('Total found  :', opps.length);
  console.log('');

  if (opps.length === 0) {
    console.log('No opportunities have deadline/assessmentDate/interviewDate set.');
    await mongoose.disconnect();
    return;
  }

  opps.forEach((o, i) => {
    const dates = [o.deadline, o.assessmentDate, o.interviewDate]
      .filter(Boolean)
      .map(d => new Date(d));
    const earliest  = new Date(Math.min(...dates.map(d => d.getTime())));
    const isPast    = earliest < now;
    const inWindow  = earliest >= now && earliest <= in24h;
    const tag = isPast    ? '⏰ PAST'
              : inWindow  ? '🔔 REMINDER DUE (<24h)'
              :              '📅 FUTURE';

    line();
    console.log(`[${i + 1}] ${tag}`);
    console.log(`  company        : ${o.company}`);
    console.log(`  role           : ${(o.role || '—').slice(0, 70)}`);
    console.log(`  status         : ${o.status}`);
    console.log(`  deadline       : ${o.deadline       ? new Date(o.deadline).toLocaleString('en-IN')       : '—'}`);
    console.log(`  assessmentDate : ${o.assessmentDate ? new Date(o.assessmentDate).toLocaleString('en-IN') : '—'}`);
    console.log(`  interviewDate  : ${o.interviewDate  ? new Date(o.interviewDate).toLocaleString('en-IN')  : '—'}`);

    if (isPast)   console.log('  NOTE: All dates are in the past — no reminder needed.');
    if (inWindow) console.log('  NOTE: Within 24h — scheduler WILL send a WhatsApp reminder.');
  });

  line('=');
  console.log('SUMMARY');
  line('=');

  const allPast  = opps.filter(o =>
    [o.deadline, o.assessmentDate, o.interviewDate]
      .filter(Boolean)
      .every(d => new Date(d) < now)
  );
  const anyFuture = opps.filter(o =>
    [o.deadline, o.assessmentDate, o.interviewDate]
      .filter(Boolean)
      .some(d => new Date(d) >= now)
  );
  const dueNow = opps.filter(o =>
    [o.deadline, o.assessmentDate, o.interviewDate]
      .filter(Boolean)
      .some(d => { const dt = new Date(d); return dt >= now && dt <= in24h; })
  );

  console.log(`  Total with dates      : ${opps.length}`);
  console.log(`  All dates past        : ${allPast.length}`);
  console.log(`  Has future date       : ${anyFuture.length}`);
  console.log(`  Due within 24h (→ WhatsApp) : ${dueNow.length}`);

  if (dueNow.length > 0) {
    console.log('');
    console.log('  Opportunities that WILL get a reminder:');
    dueNow.forEach(o => console.log(`    • ${o.company} / ${o.role} [${o.status}]`));
  } else {
    console.log('');
    console.log('  No opportunities fall within the 24h reminder window right now.');
    if (allPast.length === opps.length) {
      console.log('  All extracted dates are in the past.');
      console.log('  → Run reprocess-emails.js to re-extract dates from newer emails.');
    }
  }
  line('=');

  await mongoose.disconnect();
  process.exit(0);
}).catch(err => { console.error(err); process.exit(1); });
