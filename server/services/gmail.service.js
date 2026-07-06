const { google } = require('googleapis');
const User = require('../models/User.model');

// ─── OAuth client ──────────────────────────────────────────────────────────────
const getOAuthClient = (user) => {
  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );
  oauth2Client.setCredentials({
    access_token:  user.gmail.accessToken,
    refresh_token: user.gmail.refreshToken,
    expiry_date:   user.gmail.tokenExpiry?.getTime(),
  });
  return oauth2Client;
};

// ─── Token refresh ─────────────────────────────────────────────────────────────
const refreshAccessToken = async (user) => {
  const oauth2Client = getOAuthClient(user);
  const { credentials } = await oauth2Client.refreshAccessToken();

  user.gmail.accessToken = credentials.access_token;
  user.gmail.tokenExpiry = new Date(credentials.expiry_date);
  if (credentials.refresh_token) user.gmail.refreshToken = credentials.refresh_token;
  await user.save();

  return credentials.access_token;
};

// ─── Body decoder ──────────────────────────────────────────────────────────────
const decodeBody = (payload) => {
  if (payload.body?.data) {
    return Buffer.from(payload.body.data, 'base64url').toString('utf-8');
  }
  if (payload.parts) {
    for (const part of payload.parts) {
      if (part.mimeType === 'text/plain' || part.mimeType === 'text/html') {
        const text = decodeBody(part);
        if (text) return text;
      }
    }
  }
  return '';
};

// ─── Gmail query ───────────────────────────────────────────────────────────────
// Matches opportunity-related emails from known platforms and by subject keyword.
// Noise (OTPs, payments, deliveries) is excluded at the query level; the
// rule-based classifier in ai.service.js is the second line of defence.
const GMAIL_QUERY =
  'from:internshala.com OR from:unstop.com OR from:dare2compete.com' +
  ' OR from:foundit.in OR from:linkedin.com OR from:naukri.com' +
  ' OR from:hackerearth.com OR from:hackerrank.com OR from:devfolio.co' +
  ' OR from:aicte-india.org OR from:letsintern.com OR from:instahyre.com' +
  ' OR subject:internship OR subject:placement OR subject:recruitment' +
  ' OR subject:assessment OR subject:interview OR subject:shortlisted' +
  ' OR subject:hackathon OR subject:competition OR subject:buildathon' +
  ' OR subject:"job offer" OR subject:"offer letter"' +
  ' OR subject:"you have been selected" OR subject:"congratulations"' +
  ' OR subject:"next round" OR subject:"next steps"' +
  ' OR subject:application OR subject:registered OR subject:"round 2" OR subject:"round 3"' +
  ' -subject:OTP -subject:"one time password" -subject:transaction -subject:payment' +
  ' -subject:order -subject:delivery -from:amazon -from:flipkart -from:swiggy -from:zomato';

// ─── Main fetch function ────────────────────────────────────────────────────────
const fetchNewEmails = async (user) => {
  // Refresh token if within 5 minutes of expiry or already expired
  const expiryBuffer = 5 * 60 * 1000;
  if (!user.gmail.tokenExpiry || Date.now() >= user.gmail.tokenExpiry.getTime() - expiryBuffer) {
    await refreshAccessToken(user);
  }

  const oauth2Client = getOAuthClient(user);
  const gmail = google.gmail({ version: 'v1', auth: oauth2Client });

  // Build query:
  //  • Start with GMAIL_QUERY (opportunity-related filter)
  //  • Always exclude Trash (-in:trash) — Spam is included via includeSpamTrash: true
  //  • Append after: timestamp when we have a previous sync time
  let query = `${GMAIL_QUERY} -in:trash`;

  if (user.gmail.lastSyncedAt) {
    const afterEpoch = Math.floor(user.gmail.lastSyncedAt.getTime() / 1000);
    query += ` after:${afterEpoch}`;
  }

  // includeSpamTrash: true — searches Inbox + Spam (Trash excluded by -in:trash above)
  console.log('[Gmail] Searching Inbox + Spam (excluding Trash)');
  console.log('[Gmail] Query:', query);
  console.log('[Gmail] lastSyncedAt:', user.gmail.lastSyncedAt || 'none (full sync)');

  const listRes = await gmail.users.messages.list({
    userId: 'me',
    q: query,
    maxResults: 50,
    includeSpamTrash: true,
  });

  const messageRefs = listRes.data.messages || [];
  console.log('[Gmail] Messages matching query:', messageRefs.length);

  if (!messageRefs.length) return [];

  // Fetch full message details in parallel
  const rawEmails = await Promise.all(
    messageRefs.map(({ id }) =>
      gmail.users.messages.get({ userId: 'me', id, format: 'full' })
    )
  );

  // Update lastSyncedAt
  await User.findByIdAndUpdate(user._id, { 'gmail.lastSyncedAt': new Date() });

  return rawEmails.map(({ data }) => {
    const headers = data.payload?.headers || [];
    const get = (name) => headers.find(h => h.name.toLowerCase() === name)?.value || '';

    return {
      gmailMessageId: data.id,
      threadId:       data.threadId,
      subject:        get('subject'),
      from:           get('from'),
      receivedAt:     new Date(parseInt(data.internalDate)),
      snippet:        data.snippet || '',
      body:           decodeBody(data.payload),
    };
  });
};

module.exports = { fetchNewEmails, refreshAccessToken, getOAuthClient };
