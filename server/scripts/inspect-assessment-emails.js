require('dotenv').config();
const mongoose = require('mongoose');
const Email    = require('../models/Email.model');

const line = (ch) => console.log((ch || '─').repeat(70));

mongoose.connect(process.env.MONGODB_URI).then(async () => {

  const emails = await Email.find({ classification: 'assessment' })
    .sort({ receivedAt: -1 })
    .limit(3)
    .lean();

  line('=');
  console.log('ASSESSMENT EMAIL INSPECTION (3 most recent)');
  line('=');
  console.log('');

  if (!emails.length) {
    console.log('No assessment emails found in DB.');
    await mongoose.disconnect(); return;
  }

  emails.forEach((e, i) => {
    line();
    console.log(`[${i + 1}] subject   : "${e.subject}"`);
    console.log(`     receivedAt: ${e.receivedAt}`);
    console.log('');
    console.log('  SNIPPET:');
    console.log('  ' + (e.snippet || '(empty)'));
    console.log('');
    console.log('  BODY FIELD IN DB:');

    // Check every field on the document for anything that looks like body text
    const keys = Object.keys(e).filter(k =>
      !['_id','userId','opportunityId','gmailMessageId','threadId',
        'from','subject','receivedAt','snippet','classification',
        'extracted','processed','processingError','createdAt','updatedAt','__v'
      ].includes(k)
    );
    if (keys.length) {
      console.log('  Extra fields found:', keys);
    } else {
      console.log('  ⚠  No "body" field — Email schema does NOT store the full email body.');
      console.log('     Only subject + snippet + extracted{} are persisted.');
    }

    console.log('');
    console.log('  EXTRACTED (full object):');
    console.log(JSON.stringify(e.extracted, null, 4).split('\n').map(l => '  ' + l).join('\n'));
    console.log('');
    console.log('  DATE ANALYSIS:');
    console.log('  extracted.assessmentDate :', e.extracted?.assessmentDate || 'NULL');
    console.log('  extracted.interviewDate  :', e.extracted?.interviewDate  || 'NULL');
    console.log('  extracted.deadline       :', e.extracted?.deadline       || 'NULL');
    console.log('');
    console.log('  SNIPPET DATE SCAN:');

    // Run the same date patterns the parser uses against the snippet
    const snippet = e.snippet || '';
    const subject = e.subject || '';
    const text    = `${subject} ${snippet}`.toLowerCase();

    const patterns = [
      { name: 'ISO YYYY-MM-DD',         re: /\b(\d{4}-\d{2}-\d{2})\b/g },
      { name: 'DD/MM/YYYY numeric',      re: /\b(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})\b/g },
      { name: 'DD MonthName YYYY',       re: /\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s*,?\s*(\d{4})\b/gi },
      { name: 'DD MonthName (no year)',  re: /\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/gi },
      { name: 'MonthName DD YYYY',       re: /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s*(\d{4})\b/gi },
      { name: '"tomorrow"',             re: /\btomorrow\b/gi },
      { name: '"hours left"',           re: /\b(\d+(?:\.\d+)?)\s*hours?\s*(left|remaining|to go)\b/gi },
    ];

    let anyMatch = false;
    for (const { name, re } of patterns) {
      re.lastIndex = 0;
      const matches = [];
      let m;
      while ((m = re.exec(text)) !== null) matches.push(m[0]);
      if (matches.length) {
        console.log(`  MATCH [${name}]:`, matches);
        anyMatch = true;
      }
    }
    if (!anyMatch) {
      console.log('  ✗ No date pattern matched in subject+snippet.');
      console.log('  → The date is likely only in the email BODY which is not stored in DB.');
    }
  });

  line('=');
  console.log('CONCLUSION');
  line('=');
  console.log('Email schema fields stored: subject, snippet, from, extracted, classification');
  console.log('Email schema does NOT store: body (full HTML/text content)');
  console.log('');
  console.log('This means:');
  console.log('  1. reprocess-emails.js CANNOT re-extract dates from stored emails');
  console.log('     because the body was never saved to MongoDB.');
  console.log('  2. Date extraction can only work on subject + snippet (Gmail preview, ~100 chars).');
  console.log('  3. For future emails, the body IS available during sync — dates will be');
  console.log('     extracted at that point IF a calendar date appears in body/snippet/subject.');
  console.log('');
  console.log('FIX OPTIONS:');
  console.log('  A. Add a "body" field to Email schema and store body during sync (permanent fix).');
  console.log('  B. Re-sync Gmail — this fetches fresh bodies and runs the new date extractor.');
  console.log('     DELETE /api/gmail/reset then POST /api/gmail/sync');
  line('=');

  await mongoose.disconnect();
  process.exit(0);
}).catch(err => { console.error(err); process.exit(1); });
