const { google } = require('googleapis');
const User = require('../models/User.model');

// Build an authenticated OAuth2 client for a user
const getOAuthClient = (user) => {
  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );
  oauth2Client.setCredentials({
    access_token: user.gmail.accessToken,
    refresh_token: user.gmail.refreshToken,
    expiry_date: user.gmail.tokenExpiry?.getTime(),
  });
  return oauth2Client;
};

// Refresh access token if expired and persist new tokens to DB
const refreshAccessToken = async (user) => {
  const oauth2Client = getOAuthClient(user);
  const { credentials } = await oauth2Client.refreshAccessToken();

  user.gmail.accessToken = credentials.access_token;
  user.gmail.tokenExpiry = new Date(credentials.expiry_date);
  if (credentials.refresh_token) {
    user.gmail.refreshToken = credentials.refresh_token;
  }
  await user.save();

  return credentials.access_token;
};

// Decode base64url Gmail message body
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

// Build Gmail search query for career-related emails
const GMAIL_QUERY =
  'from:internshala.com OR from:unstop.com OR from:dare2compete.com OR from:foundit.in OR from:linkedin.com OR from:noreply@unstop.com' +
  ' OR subject:internship OR subject:assessment OR subject:interview' +
  ' OR subject:offer OR subject:application OR subject:hackathon' +
  ' OR subject:registered OR subject:registration OR subject:shortlisted' +
  ' OR subject:selected OR subject:congratulations OR subject:competition';

const fetchNewEmails = async (user) => {
  // Refresh token if within 5 minutes of expiry or already expired
  const expiryBuffer = 5 * 60 * 1000;
  if (
    !user.gmail.tokenExpiry ||
    Date.now() >= user.gmail.tokenExpiry.getTime() - expiryBuffer
  ) {
    await refreshAccessToken(user);
  }

  const oauth2Client = getOAuthClient(user);
  const gmail = google.gmail({ version: 'v1', auth: oauth2Client });

  // Build query — only fetch emails after last sync
  let query = "";
  if (user.gmail.lastSyncedAt) {
    // Gmail uses epoch seconds in the after: operator
    const afterEpoch = Math.floor(user.gmail.lastSyncedAt.getTime() / 1000);
    query += ` after:${afterEpoch}`;
  }
  console.log("QUERY:", query);
  const listRes = await gmail.users.messages.list({
    userId: 'me',
    q: query,
    maxResults: 50,
  });
  console.log(
  "EMAILS FOUND:",
  listRes.data.messages?.length || 0
  );

  const messageRefs = listRes.data.messages || [];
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
      threadId: data.threadId,
      subject: get('subject'),
      from: get('from'),
      receivedAt: new Date(parseInt(data.internalDate)),
      snippet: data.snippet || '',
      body: decodeBody(data.payload),
    };
  });
};

module.exports = { fetchNewEmails, refreshAccessToken, getOAuthClient };
