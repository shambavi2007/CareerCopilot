/**
 * whatsapp.service.js
 *
 * Wraps the Twilio WhatsApp API.
 * All functions are synchronous-safe to call (async, never throw uncaught).
 *
 * Required env vars:
 *   TWILIO_ACCOUNT_SID    — from console.twilio.com
 *   TWILIO_AUTH_TOKEN     — from console.twilio.com
 *   TWILIO_WHATSAPP_NUMBER — e.g. whatsapp:+14155238886 (Twilio Sandbox number)
 */

const Notification = require('../models/Notification.model');

// ─── Lazy-init Twilio client ──────────────────────────────────────────────────
// We initialise on first use so missing env vars don't crash the server on boot.
let _client = null;

const getClient = () => {
  if (_client) return _client;

  const sid   = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;

  if (!sid || !token) {
    throw new Error(
      '[WhatsApp] TWILIO_ACCOUNT_SID or TWILIO_AUTH_TOKEN is not set in .env'
    );
  }

  _client = require('twilio')(sid, token);
  return _client;
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Returns today as YYYY-MM-DD in UTC, used for the dedup sentDate key. */
const todayUTC = () => new Date().toISOString().slice(0, 10);

/**
 * Normalise a phone number to E.164 whatsapp: format.
 * Accepts "+91xxxxxxxxxx" or "whatsapp:+91xxxxxxxxxx".
 */
const toWhatsApp = (phoneNumber) => {
  const stripped = phoneNumber.replace(/^whatsapp:/, '').trim();
  return `whatsapp:${stripped}`;
};

// ─── Core send function ───────────────────────────────────────────────────────

/**
 * sendWhatsAppNotification(phoneNumber, message)
 *
 * Sends a WhatsApp message via Twilio and returns the message SID.
 * Does NOT perform dedup — call sendWithDedup for dedup-aware sending.
 *
 * @param {string} phoneNumber  Recipient in E.164 format, e.g. "+91xxxxxxxxxx"
 * @param {string} message      Plain-text message body
 * @returns {Promise<string>}   Twilio message SID
 */
const sendWhatsAppNotification = async (phoneNumber, message) => {
  const from = process.env.TWILIO_WHATSAPP_NUMBER;
  if (!from) throw new Error('[WhatsApp] TWILIO_WHATSAPP_NUMBER is not set in .env');

  const to = toWhatsApp(phoneNumber);

  console.log(`[WhatsApp] Sending to ${to}…`);
  console.log(`[WhatsApp] Message preview: ${message.slice(0, 80)}`);

  const msg = await getClient().messages.create({
    from: toWhatsApp(from),
    to,
    body: message,
  });

  console.log(`[WhatsApp] Sent — SID: ${msg.sid}`);
  return msg.sid;
};

// ─── Dedup-aware send ─────────────────────────────────────────────────────────

/**
 * sendWithDedup(options)
 *
 * Checks Notification history before sending.
 * Skips sending if the same (userId, opportunityId, eventType) was already
 * sent. Persists result to Notification collection.
 *
 * @param {Object} opts
 * @param {string}   opts.phoneNumber
 * @param {string}   opts.message
 * @param {ObjectId} opts.userId
 * @param {ObjectId|null} opts.opportunityId
 * @param {string}   opts.eventType  'assessment'|'interview'|'deadline'|'test'|'manual'
 * @returns {Promise<{sent: boolean, reason?: string, sid?: string}>}
 */
const sendWithDedup = async ({ phoneNumber, message, userId, opportunityId, eventType }) => {
  const sentDate = todayUTC();

  // ── Dedup check ─────────────────────────────────────────────────────────────
  const alreadySent = await Notification.findOne({
    userId,
    opportunityId: opportunityId || null,
    eventType,
  });

  if (alreadySent) {
    console.log(
      `[WhatsApp] SKIPPED (already sent) — eventType=${eventType} opportunityId=${opportunityId}`
    );
    return { sent: false, reason: 'already sent' };
  }

  // ── Send ────────────────────────────────────────────────────────────────────
  let sid = null;
  let errorMsg = null;
  let status = 'sent';

  try {
    sid = await sendWhatsAppNotification(phoneNumber, message);
  } catch (err) {
    console.error('[WhatsApp] Failed:', err.message);
    errorMsg = err.message;
    status   = 'failed';
  }

  // ── Persist to Notification history ────────────────────────────────────────
  try {
    await Notification.create({
      userId,
      opportunityId: opportunityId || null,
      phoneNumber,
      eventType,
      sentDate,
      message,
      status,
      twilioSid: sid,
      error: errorMsg,
    });
  } catch (dbErr) {
    // Unique index violation = race condition (two requests at same time) — safe to ignore
    if (dbErr.code !== 11000) {
      console.error('[WhatsApp] Failed to persist notification record:', dbErr.message);
    }
  }

  if (status === 'failed') {
    return { sent: false, reason: errorMsg };
  }

  return { sent: true, sid };
};

// ─── Message formatters ───────────────────────────────────────────────────────

/**
 * Build the formatted opportunity alert message body.
 */
const formatOpportunityMessage = (opp) => {
  const deadline = opp.deadline
    ? new Date(opp.deadline).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : 'N/A';

  return [
    '🎯 *CareerCopilot Alert*',
    '',
    `*Company:*  ${opp.company}`,
    `*Role:*     ${opp.role}`,
    `*Status:*   ${opp.status || 'N/A'}`,
    `*Deadline:* ${deadline}`,
    '',
    'Login to CareerCopilot for more details.',
  ].join('\n');
};

/**
 * Build a reminder message for an upcoming event.
 * eventType: 'assessment' | 'interview' | 'deadline'
 */
const formatReminderMessage = (opp, eventType) => {
  const eventLabel = {
    assessment: '📝 Assessment',
    interview:  '🗣️ Interview',
    deadline:   '⏰ Deadline',
  }[eventType] || 'Event';

  const eventDate = {
    assessment: opp.assessmentDate,
    interview:  opp.interviewDate,
    deadline:   opp.deadline,
  }[eventType];

  const dateStr = eventDate
    ? new Date(eventDate).toLocaleString('en-IN', {
        day: 'numeric', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit',
      })
    : 'soon';

  return [
    `⚠️ *CareerCopilot Reminder*`,
    '',
    `Your *${eventLabel}* is coming up in less than 24 hours!`,
    '',
    `*Company:* ${opp.company}`,
    `*Role:*    ${opp.role}`,
    `*When:*    ${dateStr}`,
    '',
    'Good luck! Login to CareerCopilot to review details.',
  ].join('\n');
};

module.exports = {
  sendWhatsAppNotification,
  sendWithDedup,
  formatOpportunityMessage,
  formatReminderMessage,
};
