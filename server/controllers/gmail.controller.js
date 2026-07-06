const { google } = require('googleapis');
const User = require('../models/User.model');
const Email = require('../models/Email.model');
const Opportunity = require('../models/Opportunity.model');
const asyncHandler = require('../utils/asyncHandler');
const { success, error } = require('../utils/apiResponse');
const gmailService = require('../services/gmail.service');
const parserService = require('../services/parser.service');

const getOAuth2Client = () =>
  new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );

// GET /api/gmail/connect — generate OAuth URL and return it
const connect = asyncHandler(async (req, res) => {
  const oauth2Client = getOAuth2Client();
  const url = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: [
      'https://mail.google.com/',
      'https://www.googleapis.com/auth/userinfo.email',
    ],
    state: req.user._id.toString(), // pass userId through OAuth flow
  });
  return success(res, { url }, 'Gmail OAuth URL generated.');
});

// GET /api/gmail/callback — exchange code for tokens and save
const callback = async (req, res) => {
  const { code, state: userId, error: oauthError } = req.query;

  console.log('[Gmail Callback] code:', !!code, '| userId:', userId, '| error:', oauthError);
  console.log('[Gmail Callback] REDIRECT_URI used:', process.env.GOOGLE_REDIRECT_URI);

  if (oauthError) return res.status(400).json({ success: false, message: `Google OAuth error: ${oauthError}` });
  if (!code || !userId) return res.status(400).json({ success: false, message: 'Missing code or state.' });

  try {
    const oauth2Client = getOAuth2Client();
    const { tokens } = await oauth2Client.getToken(code);
    console.log('[Gmail Callback] tokens received:', !!tokens.access_token);

    oauth2Client.setCredentials(tokens);
    const oauth2 = google.oauth2({ version: 'v2', auth: oauth2Client });
    const { data: profile } = await oauth2.userinfo.get();
    console.log('[Gmail Callback] profile email:', profile.email);

    await User.findByIdAndUpdate(userId, {
      'gmail.connected': true,
      'gmail.accessToken': tokens.access_token,
      'gmail.refreshToken': tokens.refresh_token,
      'gmail.tokenExpiry': new Date(tokens.expiry_date),
      'gmail.syncedEmail': profile.email,
      'gmail.lastSyncedAt': null,
    });

    res.redirect(`${process.env.CLIENT_URL}/dashboard`);
  } catch (err) {
    console.error('[Gmail Callback] ERROR:', err.message, err.response?.data);
    res.redirect(`${process.env.CLIENT_URL}/settings?gmail=error&msg=${encodeURIComponent(err.message)}`);
  }
};

// GET /api/gmail/status
const status = asyncHandler(async (req, res) => {
  const { gmail } = req.user;
  return success(res, {
    connected: gmail.connected,
    syncedEmail: gmail.syncedEmail,
    lastSyncedAt: gmail.lastSyncedAt,
  });
});

// POST /api/gmail/sync — manual trigger
const sync = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id); // fresh copy with tokens

  if (!user.gmail.connected) {
    return error(res, 'Gmail is not connected.', 400);
  }

  const rawEmails = await gmailService.fetchNewEmails(user);
  console.log('[Sync] Raw emails fetched:', rawEmails.length);
  let newOpportunities = 0;
  let synced = 0;

  for (const rawEmail of rawEmails) {
    const result = await parserService.processEmail(rawEmail, user);
    if (result.action !== 'skipped') synced++;
    if (result.action === 'created') newOpportunities++;
  }

  return success(res, { synced, newOpportunities }, `Sync complete. ${synced} emails processed.`);
});

// DELETE /api/gmail/reset — wipe all Email + Opportunity records for this user
// so the next sync re-classifies everything from scratch with the fixed classifier.
// Demo records (isDemo: true) are preserved — they are not Gmail-synced data.
const reset = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const emailResult = await Email.deleteMany({ userId });
  // Only delete real Gmail-synced opportunities — preserve demo records
  const oppResult = await Opportunity.deleteMany({ userId, isDemo: { $ne: true } });
  // Also clear lastSyncedAt so Gmail returns the full history on next sync
  await User.findByIdAndUpdate(userId, { 'gmail.lastSyncedAt': null });
  console.log(`[Reset] Deleted ${emailResult.deletedCount} emails and ${oppResult.deletedCount} opportunities for user ${userId}`);
  return success(res, {
    emailsDeleted: emailResult.deletedCount,
    opportunitiesDeleted: oppResult.deletedCount,
  }, 'Gmail-synced records cleared. Demo data preserved. Run sync to re-process.');
});

// DELETE /api/gmail/disconnect
const disconnect = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);

  // Attempt to revoke token with Google
  if (user.gmail.accessToken) {
    try {
      const oauth2Client = getOAuth2Client();
      oauth2Client.setCredentials({ access_token: user.gmail.accessToken });
      await oauth2Client.revokeCredentials();
    } catch (revokeErr) {
      // Non-fatal — still clear local tokens
      console.warn('[Gmail] Token revoke failed:', revokeErr.message);
    }
  }

  await User.findByIdAndUpdate(user._id, {
    'gmail.connected': false,
    'gmail.accessToken': null,
    'gmail.refreshToken': null,
    'gmail.tokenExpiry': null,
    'gmail.syncedEmail': null,
  });

  return success(res, null, 'Gmail disconnected successfully.');
});

module.exports = { connect, callback, status, sync, disconnect, reset };
