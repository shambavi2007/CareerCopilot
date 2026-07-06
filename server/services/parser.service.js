const Email = require('../models/Email.model');
const Opportunity = require('../models/Opportunity.model');
const { extractOpportunityData } = require('./ai.service');

// ─── Status progression order (for update logic) ─────────────────────────────
const STATUS_ORDER = ['Applied', 'Assessment', 'Interview', 'Offer', 'Rejected', 'Withdrawn'];
const isMoreAdvanced = (newStatus, currentStatus) =>
  STATUS_ORDER.indexOf(newStatus) > STATUS_ORDER.indexOf(currentStatus);

// ─── Classification → Status mapping ─────────────────────────────────────────
//
// THIS IS THE AUTHORITATIVE MAPPING. No other code should derive status
// from a fallback like `extracted.status || 'Applied'`.
//
//   'opportunity'  → 'Opportunity'   unactioned lead, excluded from pipeline counts
//   'confirmation' → 'Applied'
//   'assessment'   → 'Assessment'
//   'interview'    → 'Interview'
//   'offer'        → 'Offer'
//   'rejection'    → 'Rejected'
//
const CLASSIFICATION_TO_STATUS = {
  opportunity:  'Opportunity',
  confirmation: 'Applied',
  assessment:   'Assessment',
  interview:    'Interview',
  offer:        'Offer',
  rejection:    'Rejected',
};

/**
 * Derive the status to save in the Opportunity document.
 *
 * Rules:
 *  1. 'opportunity' classification ALWAYS → 'Opportunity'. Never 'Applied'.
 *  2. For all other classifications, use extracted.status if the classifier
 *     set it explicitly, otherwise fall back to CLASSIFICATION_TO_STATUS.
 *  3. Never use a bare `|| 'Applied'` fallback — that was the root cause bug.
 */
const resolveStatus = (classification, extractedStatus) => {
  if (classification === 'opportunity') return 'Opportunity';
  return extractedStatus || CLASSIFICATION_TO_STATUS[classification] || null;
};

// ─── Tracking set ─────────────────────────────────────────────────────────────
// Classifications that create / update an Opportunity document.
const TRACKING_CLASSIFICATIONS = new Set([
  'opportunity',
  'confirmation',
  'assessment',
  'interview',
  'offer',
  'rejection',
]);

// ─── Career pre-filter ────────────────────────────────────────────────────────
// Broad keyword list — intentionally permissive. The classifier is the real
// gatekeeper; this just avoids running it on obvious non-career emails.
const CAREER_KEYWORDS = [
  'internship', 'hackathon', 'competition', 'buildathon',
  'registered', 'registration', 'application', 'applied',
  'shortlisted', 'selected', 'congratulations',
  'assessment', 'interview', 'offer', 'rejected', 'regret',
  'placement', 'recruitment', 'hiring', 'opportunity',
  'summer of code', 'unstop', 'internshala', 'foundit',
  'hackerearth', 'hackerrank', 'mettl', 'hirevue',
  'next round', 'round 2', 'round 3',
  'apply now', 'career', 'job opening', 'job alert',
  'developer', 'engineer', 'analyst', 'manager', 'designer',
  'drive', 'walk-in', 'walkin', 'campus',
];

const isCareerEmail = (subject, snippet) => {
  const text = `${subject} ${snippet}`.toLowerCase();
  const matched = CAREER_KEYWORDS.find((kw) => text.includes(kw));
  if (matched) console.log(`[Parser] Pre-filter matched: "${matched}" → "${subject}"`);
  return !!matched;
};

const saveEmailOnly = (data) => Email.create({ ...data, processed: true });

// ─── Main processor ───────────────────────────────────────────────────────────

const processEmail = async (rawEmail, user) => {
  const { gmailMessageId, threadId, subject, from, receivedAt, snippet, body } = rawEmail;

  console.log(`\n[Parser] ── Processing: "${subject}"`);
  console.log(`[Parser]    From: ${from}`);

  // ── Skip already-processed emails ─────────────────────────────────────────
  const existing = await Email.findOne({ gmailMessageId });
  if (existing) {
    console.log(`[Parser] SKIPPED (already in DB): "${subject}"`);
    return { action: 'skipped', reason: 'already processed' };
  }

  // ── Career pre-filter ──────────────────────────────────────────────────────
  if (!isCareerEmail(subject, snippet)) {
    console.log(`[Parser] NOISE SKIPPED: "${subject}"`);
    await saveEmailOnly({
      userId: user._id, gmailMessageId, threadId, from, subject,
      receivedAt, snippet, classification: 'other', extracted: {},
    });
    return { action: 'skipped', reason: 'not career related' };
  }

  // ── Rule-based classification ──────────────────────────────────────────────
  // Pass snippet as 4th arg so date extraction has subject + body + snippet
  const extracted = extractOpportunityData(subject, body, from, snippet);

  // Only hard-skip when confidence === 0 (confirmed noise)
  if (!extracted || extracted.confidence === 0) {
    console.log(`[Parser] SKIPPED (confidence=0): "${subject}"`);
    await saveEmailOnly({
      userId: user._id, gmailMessageId, threadId, from, subject,
      receivedAt, snippet, classification: 'other', extracted: extracted || {},
    });
    return { action: 'skipped', reason: 'classified as other' };
  }

  const classification = extracted.classification || 'other';

  // ── Resolve status — SINGLE SOURCE OF TRUTH ──────────────────────────────
  // resolveStatus() is the ONLY place status is determined.
  // It never falls back to 'Applied' for 'opportunity' classification.
  const finalStatus = resolveStatus(classification, extracted.status);

  console.log('[STATUS DEBUG]', {
    subject,
    classification,
    extractedStatus: extracted.status,
    finalStatus,
  });
  console.log('[DATE DEBUG] Extracted from email:', {
    assessmentDate: extracted.assessmentDate,
    interviewDate:  extracted.interviewDate,
    deadline:       extracted.deadline,
  });

  // ── Non-tracking classifications — save email, no Opportunity ─────────────
  if (!TRACKING_CLASSIFICATIONS.has(classification)) {
    console.log(`[Parser] OTHER (not tracked): "${subject}"`);
    await saveEmailOnly({
      userId: user._id, gmailMessageId, threadId, from, subject,
      receivedAt, snippet, classification, extracted,
    });
    return { action: 'skipped', reason: 'not a tracking classification' };
  }

  // ── Create or update Opportunity ───────────────────────────────────────────
  console.log(`[Parser] TRACKING → creating/updating Opportunity`);

  let opportunity;
  let action;

  // Look for an existing record by user + company + role
  if (extracted.company && extracted.role) {
    opportunity = await Opportunity.findOne({
      userId:  user._id,
      company: extracted.company,
      role:    extracted.role,
    });
  }

  if (opportunity) {
    // Update status only if the new resolved status is more advanced in the pipeline.
    // 'Opportunity' is not in STATUS_ORDER so isMoreAdvanced returns false for it,
    // which means an existing pipeline record won't be downgraded to 'Opportunity'.
    if (finalStatus && isMoreAdvanced(finalStatus, opportunity.status)) {
      console.log(`[Parser] Advancing status: ${opportunity.status} → ${finalStatus}`);
      opportunity.status = finalStatus;
    }
    if (extracted.nextAction)     opportunity.nextAction     = extracted.nextAction;
    if (extracted.deadline)       opportunity.deadline       = new Date(extracted.deadline);
    if (extracted.assessmentDate) opportunity.assessmentDate = new Date(extracted.assessmentDate);
    if (extracted.interviewDate)  opportunity.interviewDate  = new Date(extracted.interviewDate);
    action = 'updated';
  } else {
    // Derive safe company/role defaults — schema requires both fields
    const company = extracted.company || (() => {
      const words = subject.split(/\s+/);
      return words.find((w) => /^[A-Z]/.test(w) && w.length > 2) || 'Unknown';
    })();
    const role = extracted.role || subject.slice(0, 80) || 'Unknown';

    opportunity = new Opportunity({
      userId:   user._id,
      company,
      role,
      type:     extracted.type     || 'Internship',
      platform: extracted.platform || 'Other',
      // ↓ finalStatus — never `extracted.status || 'Applied'`
      status:   finalStatus,
      nextAction:     extracted.nextAction,
      deadline:       extracted.deadline       ? new Date(extracted.deadline)       : undefined,
      assessmentDate: extracted.assessmentDate ? new Date(extracted.assessmentDate) : undefined,
      interviewDate:  extracted.interviewDate  ? new Date(extracted.interviewDate)  : undefined,
    });
    action = 'created';
  }

  // Urgent flag — assessment or interview within 48 hours
  const urgentDate = opportunity.assessmentDate || opportunity.interviewDate;
  if (urgentDate) {
    const hoursUntil = (urgentDate - Date.now()) / (1000 * 60 * 60);
    opportunity.urgent = hoursUntil <= 48 && hoursUntil >= 0;
  }

  await opportunity.save();

  const emailRecord = await saveEmailOnly({
    userId:        user._id,
    opportunityId: opportunity._id,
    gmailMessageId, threadId, from, subject, receivedAt, snippet,
    classification, extracted,
  });

  if (!opportunity.sourceEmailIds.includes(emailRecord._id)) {
    opportunity.sourceEmailIds.push(emailRecord._id);
    await opportunity.save();
  }

  console.log(`[Parser] ✓ ${action.toUpperCase()}: "${opportunity.company}" / "${opportunity.role}" → status=${opportunity.status}`);

  return { opportunity, email: emailRecord, action };
};

module.exports = { processEmail };
