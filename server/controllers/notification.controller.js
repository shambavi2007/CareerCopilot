/**
 * notification.controller.js
 *
 * POST /api/notifications/whatsapp/test
 *   → sends a test WhatsApp message to the provided phone number
 *
 * POST /api/notifications/whatsapp/opportunity
 *   → sends a formatted opportunity alert to the provided phone number
 */

const Opportunity  = require('../models/Opportunity.model');
const asyncHandler = require('../utils/asyncHandler');
const { success, error } = require('../utils/apiResponse');
const {
  sendWhatsAppNotification,
  sendWithDedup,
  formatOpportunityMessage,
} = require('../services/whatsapp.service');

// ── POST /api/notifications/whatsapp/test ─────────────────────────────────────
const sendTestNotification = asyncHandler(async (req, res) => {
  const { phoneNumber } = req.body;

  if (!phoneNumber) {
    console.error('[WhatsApp] Error: phoneNumber missing in request body');
    return error(res, 'phoneNumber is required.', 400);
  }

  // Validate env vars before attempting anything
  if (!process.env.TWILIO_ACCOUNT_SID) {
    console.error('[WhatsApp] Error: TWILIO_ACCOUNT_SID is not set in .env');
    return error(res, 'TWILIO_ACCOUNT_SID is not configured on the server.', 500);
  }
  if (!process.env.TWILIO_AUTH_TOKEN) {
    console.error('[WhatsApp] Error: TWILIO_AUTH_TOKEN is not set in .env');
    return error(res, 'TWILIO_AUTH_TOKEN is not configured on the server.', 500);
  }
  if (!process.env.TWILIO_WHATSAPP_NUMBER) {
    console.error('[WhatsApp] Error: TWILIO_WHATSAPP_NUMBER is not set in .env');
    return error(res, 'TWILIO_WHATSAPP_NUMBER is not configured on the server.', 500);
  }

  console.log(`[WhatsApp] Test notification requested → ${phoneNumber}`);
  console.log(`[WhatsApp] Using sender: ${process.env.TWILIO_WHATSAPP_NUMBER}`);

  try {
    const message = 'CareerCopilot WhatsApp integration is working successfully 🚀';
    const sid = await sendWhatsAppNotification(phoneNumber, message);

    console.log('[WhatsApp] Message sent');
    console.log(`[WhatsApp] SID: ${sid}`);

    // Return exact shape requested: { success: true, sid }
    return res.status(200).json({ success: true, sid });

  } catch (err) {
    console.error('[WhatsApp] Error:', err.message);
    console.error('[WhatsApp] Full error:', err);
    return error(res, `Failed to send WhatsApp message: ${err.message}`, 500);
  }
});

// ── POST /api/notifications/whatsapp/opportunity ──────────────────────────────
const sendOpportunityNotification = asyncHandler(async (req, res) => {
  const { phoneNumber, opportunityId } = req.body;

  if (!phoneNumber)    return error(res, 'phoneNumber is required.', 400);
  if (!opportunityId) return error(res, 'opportunityId is required.', 400);

  // Fetch the opportunity (must belong to the authenticated user)
  const opp = await Opportunity.findOne({
    _id:    opportunityId,
    userId: req.user._id,
  });

  if (!opp) {
    return error(res, 'Opportunity not found or does not belong to you.', 404);
  }

  console.log(`[WhatsApp] Opportunity notification requested — ${opp.company} / ${opp.role}`);

  const message = formatOpportunityMessage(opp);

  const result = await sendWithDedup({
    phoneNumber,
    message,
    userId:        req.user._id,
    opportunityId: opp._id,
    eventType:     'manual',
  });

  if (!result.sent) {
    console.log('[WhatsApp] Message sent (dedup: already sent today)');
    return success(res, { skipped: true, reason: result.reason },
      'Notification already sent today for this opportunity.');
  }

  console.log('[WhatsApp] Message sent');
  return success(res, { sid: result.sid, phoneNumber, opportunityId },
    'WhatsApp opportunity notification sent.');
});

module.exports = { sendTestNotification, sendOpportunityNotification };
