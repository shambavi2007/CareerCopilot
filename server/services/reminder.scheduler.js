/**
 * reminder.scheduler.js
 *
 * Polls MongoDB every hour for opportunities whose assessmentDate,
 * interviewDate, or deadline falls within the next 24 hours and sends
 * a WhatsApp reminder via Twilio.
 *
 * Dedup: one reminder per (userId, opportunityId, eventType) per day.
 * Call startReminderScheduler() once after connectDB() resolves.
 */

const Opportunity = require('../models/Opportunity.model');
const User        = require('../models/User.model');
const { sendWithDedup } = require('./whatsapp.service');

const INTERVAL_MS  = 60 * 60 * 1000; // every 60 minutes
const WINDOW_HOURS = 24;

// ─── Message formatters (exact formats requested) ─────────────────────────────

const fmt = (d) => d
  ? new Date(d).toLocaleString('en-IN', {
      day: 'numeric', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    })
  : 'N/A';

const buildMessage = (opp, eventType) => {
  if (eventType === 'assessment') {
    return [
      '🔔 *CareerCopilot Reminder*',
      '',
      `*Assessment:* ${opp.role || opp.company}`,
      `*Company:* ${opp.company}`,
      `*Date:* ${fmt(opp.assessmentDate)}`,
      '',
      'Good luck! Login to CareerCopilot to review details.',
    ].join('\n');
  }
  if (eventType === 'interview') {
    return [
      '🎯 *CareerCopilot Interview Reminder*',
      '',
      `*Company:* ${opp.company}`,
      `*Role:* ${opp.role}`,
      `*Date:* ${fmt(opp.interviewDate)}`,
      '',
      'Best of luck! Login to CareerCopilot to review details.',
    ].join('\n');
  }
  // deadline
  return [
    '⏰ *CareerCopilot Deadline Alert*',
    '',
    `*Opportunity:* ${opp.role || opp.company}`,
    `*Company:* ${opp.company}`,
    `*Deadline:* ${fmt(opp.deadline)}`,
    '',
    'Don\'t miss out! Login to CareerCopilot for more details.',
  ].join('\n');
};

// ─── Main pass ────────────────────────────────────────────────────────────────

const runReminderPass = async () => {
  console.log('[Reminder] ── Starting reminder pass');

  const now     = new Date();
  const horizon = new Date(now.getTime() + WINDOW_HOURS * 60 * 60 * 1000);

  console.log('[Reminder] Window:', now.toISOString(), '→', horizon.toISOString());

  // Count for diagnostics
  const totalOpps    = await Opportunity.countDocuments({});
  const withAnyDate  = await Opportunity.countDocuments({
    $or: [
      { assessmentDate: { $exists: true, $ne: null } },
      { interviewDate:  { $exists: true, $ne: null } },
      { deadline:       { $exists: true, $ne: null } },
    ],
  });
  console.log(`[Reminder] DB: ${totalOpps} total opps | ${withAnyDate} with at least one date`);

  const upcoming = await Opportunity.find({
    status: { $nin: ['Withdrawn', null] },
    $or: [
      { assessmentDate: { $gte: now, $lte: horizon } },
      { interviewDate:  { $gte: now, $lte: horizon } },
      { deadline:       { $gte: now, $lte: horizon } },
    ],
  });

  console.log(`[Reminder] Reminder candidates: ${upcoming.length}`);
  upcoming.forEach(o => {
    console.log(`  → ${o.company} / ${o.role} | assessment=${o.assessmentDate} | interview=${o.interviewDate} | deadline=${o.deadline}`);
  });

  if (upcoming.length === 0) {
    console.log('[Reminder] No upcoming events in window — pass complete.');
    return;
  }

  for (const opp of upcoming) {
    const user = await User.findById(opp.userId)
  .select('phoneNumber name notifications')
  .lean();

console.log('========== DEBUG USER ==========');
console.log('USER:', user);
console.log('PHONE RAW:', user?.phoneNumber);
console.log('TYPE:', typeof user?.phoneNumber);
console.log('===============================');

if (!user || !user.phoneNumber) {
  console.log(`[Reminder] Skipping ${opp.company}/${opp.role} — user has no phoneNumber`);
  continue;
}

// Check if WhatsApp notifications are enabled for this user
if (!user.notifications?.whatsapp) {
  console.log('[Reminder] WhatsApp notifications disabled for user');
  continue;
}

    const events = [
      { type: 'assessment', date: opp.assessmentDate },
      { type: 'interview',  date: opp.interviewDate  },
      { type: 'deadline',   date: opp.deadline        },
    ];

    for (const { type, date } of events) {
      if (!date || date < now || date > horizon) continue;

      const message = buildMessage(opp, type);
      console.log(`[Reminder] Sending ${type} reminder → ${user.phoneNumber}`);
      console.log(`[Reminder] Message:\n${message}`);

      const result = await sendWithDedup({
        phoneNumber:   user.phoneNumber,
        message,
        userId:        opp.userId,
        opportunityId: opp._id,
        eventType:     type,
      });

      if (result.sent) {
        console.log(`[Reminder] ✓ Sent — SID: ${result.sid}`);
      } else {
        console.log(`[Reminder] ⚠ Skipped — ${result.reason}`);
      }
    }
  }

  console.log('[Reminder] Pass complete.');
};

// ─── Scheduler bootstrap ──────────────────────────────────────────────────────

const startReminderScheduler = () => {
  if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_AUTH_TOKEN) {
    console.log('[Reminder] Twilio credentials not set — scheduler disabled.');
    return;
  }
  console.log(`[Reminder] Scheduler started — interval: ${INTERVAL_MS / 60000} min`);
  runReminderPass().catch(err => console.error('[Reminder] Pass error:', err.message));
  setInterval(() => {
    runReminderPass().catch(err => console.error('[Reminder] Pass error:', err.message));
  }, INTERVAL_MS);
};

module.exports = { startReminderScheduler, runReminderPass };
