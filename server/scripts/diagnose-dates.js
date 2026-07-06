/**
 * diagnose-dates.js
 *
 * One-time diagnostic script.
 * Run: node scripts/diagnose-dates.js
 *
 * Shows:
 *  1. Total opportunities with at least one date field set
 *  2. Count breakdown: hasDeadline / hasAssessmentDate / hasInterviewDate
 *  3. 10 sample opportunities with subject, classification, extracted dates
 *  4. All emails linked to assessment/interview opportunities with their
 *     raw extracted data so you can see what the parser actually saved
 */

require('dotenv').config();
const mongoose  = require('mongoose');
const connectDB = require('../config/db');

// Load models
const Opportunity = require('../models/Opportunity.model');
const Email       = require('../models/Email.model');

const line = () => console.log('─'.repeat(70));

const run = async () => {
  await connectDB();

  // ── 1. Total count with any date ──────────────────────────────────────────
  const totalOpps = await Opportunity.countDocuments({});

  const withAnyDate = await Opportunity.countDocuments({
    $or: [
      { deadline:       { $exists: true, $ne: null } },
      { assessmentDate: { $exists: true, $ne: null } },
      { interviewDate:  { $exists: true, $ne: null } },
    ],
  });

  const withDeadline       = await Opportunity.countDocuments({ deadline:       { $exists: true, $ne: null } });
  const withAssessmentDate = await Opportunity.countDocuments({ assessmentDate: { $exists: true, $ne: null } });
  const withInterviewDate  = await Opportunity.countDocuments({ interviewDate:  { $exists: true, $ne: null } });

  // Breakdown by status for context
  const byStatus = await Opportunity.aggregate([
    { $group: { _id: '$status', count: { $sum: 1 } } },
    { $sort:  { count: -1 } },
  ]);

  line();
  console.log('DATE EXTRACTION DIAGNOSTIC REPORT');
  line();
  console.log(`Total Opportunity documents : ${totalOpps}`);
  console.log(`With at least one date      : ${withAnyDate}`);
  console.log(`  hasDeadline               : ${withDeadline}`);
  console.log(`  hasAssessmentDate         : ${withAssessmentDate}`);
  console.log(`  hasInterviewDate          : ${withInterviewDate}`);
  console.log('');
  console.log('By status:');
  byStatus.forEach(s => console.log(`  ${String(s._id).padEnd(15)} : ${s.count}`));

  // ── 2. 10 sample opps that HAVE a date ────────────────────────────────────
  line();
  console.log('SAMPLE — 10 Opportunities WITH at least one date:');
  line();

  const withDates = await Opportunity.find({
    $or: [
      { deadline:       { $exists: true, $ne: null } },
      { assessmentDate: { $exists: true, $ne: null } },
      { interviewDate:  { $exists: true, $ne: null } },
    ],
  })
    .select('company role status deadline assessmentDate interviewDate sourceEmailIds')
    .limit(10)
    .lean();

  if (withDates.length === 0) {
    console.log('  ⚠  No opportunities with date fields found.');
    console.log('     This means date extraction has not populated any dates yet.');
    console.log('     Run the reprocess-emails migration script to fix existing records.');
  } else {
    withDates.forEach((o, i) => {
      console.log(`\n  [${i + 1}] ${o.company} / ${o.role}`);
      console.log(`       status         : ${o.status}`);
      console.log(`       deadline       : ${o.deadline || '—'}`);
      console.log(`       assessmentDate : ${o.assessmentDate || '—'}`);
      console.log(`       interviewDate  : ${o.interviewDate || '—'}`);
    });
  }

  // ── 3. 10 sample opps WITHOUT any date (to show the gap) ─────────────────
  line();
  console.log('SAMPLE — 10 Opportunities WITHOUT any date (to show the gap):');
  line();

  const withoutDates = await Opportunity.find({
    deadline:       { $in: [null, undefined] },
    assessmentDate: { $in: [null, undefined] },
    interviewDate:  { $in: [null, undefined] },
    status:         { $in: ['Assessment', 'Interview', 'Applied'] },
  })
    .select('company role status sourceEmailIds')
    .limit(10)
    .lean();

  withoutDates.forEach((o, i) => {
    console.log(`  [${i + 1}] ${o.company} / ${o.role} — status=${o.status}`);
  });

  // ── 4. Email records linked to Assessment / Interview opps ────────────────
  line();
  console.log('EMAIL RECORDS — Assessment & Interview emails (raw extracted data):');
  line();

  const pipelineEmails = await Email.find({
    classification: { $in: ['assessment', 'interview'] },
  })
    .select('subject classification extracted receivedAt')
    .sort({ receivedAt: -1 })
    .limit(10)
    .lean();

  if (pipelineEmails.length === 0) {
    console.log('  ⚠  No emails with classification=assessment or interview found.');
    console.log('     The classifier may not have detected any assessment/interview emails yet.');
  } else {
    pipelineEmails.forEach((e, i) => {
      console.log(`\n  [${i + 1}] "${e.subject}"`);
      console.log(`       classification  : ${e.classification}`);
      console.log(`       receivedAt      : ${e.receivedAt}`);
      console.log(`       extracted.assessmentDate : ${e.extracted?.assessmentDate || '—'}`);
      console.log(`       extracted.interviewDate  : ${e.extracted?.interviewDate  || '—'}`);
      console.log(`       extracted.deadline       : ${e.extracted?.deadline       || '—'}`);
      console.log(`       extracted.company        : ${e.extracted?.company        || '—'}`);
      console.log(`       extracted.role           : ${e.extracted?.role           || '—'}`);
      console.log(`       extracted.matchedRule    : ${e.extracted?.matchedRule    || '—'}`);
    });
  }

  // ── 5. All emails — classification distribution ───────────────────────────
  line();
  console.log('EMAIL classification distribution:');
  line();

  const emailDist = await Email.aggregate([
    { $group: { _id: '$classification', count: { $sum: 1 } } },
    { $sort:  { count: -1 } },
  ]);
  emailDist.forEach(e => console.log(`  ${String(e._id).padEnd(15)} : ${e.count}`));

  // ── 6. Quick verdict ──────────────────────────────────────────────────────
  line();
  console.log('VERDICT:');
  if (withAnyDate === 0) {
    console.log('  ✗ Date extraction is NOT working — zero opportunities have date fields.');
    console.log('  → Run:  node scripts/reprocess-emails.js');
    console.log('    This will re-parse all existing Email documents and populate dates.');
  } else if (withAssessmentDate === 0 && withInterviewDate === 0) {
    console.log('  ⚠ Only deadline dates found — assessmentDate and interviewDate are empty.');
    console.log('  → The classifier may not have received assessment/interview emails yet,');
    console.log('    OR those emails lack parseable date strings in subject/body/snippet.');
    console.log('  → Run reprocess-emails.js to re-extract with the improved date parser.');
  } else {
    console.log('  ✓ Date extraction is working for at least some records.');
    console.log(`  → ${withAssessmentDate} assessment dates, ${withInterviewDate} interview dates, ${withDeadline} deadlines.`);
  }
  line();

  await mongoose.disconnect();
  process.exit(0);
};

run().catch(err => {
  console.error('Script error:', err);
  process.exit(1);
});
