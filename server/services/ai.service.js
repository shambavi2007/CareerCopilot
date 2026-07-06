/**
 * ai.service.js — Pure rule-based email classifier.
 * No Gemini, no external LLM, no API key required.
 */

// ─── HTML stripper ────────────────────────────────────────────────────────────
const stripHtml = (html) => {
  if (!html) return '';
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\s{2,}/g, ' ').trim();
};

// ─── Platform / sender detection ─────────────────────────────────────────────
const PLATFORM_DOMAINS = [
  { domain: 'internshala',  platform: 'Internshala', company: 'Internshala' },
  { domain: 'unstop',       platform: 'Unstop',      company: 'Unstop' },
  { domain: 'dare2compete', platform: 'Unstop',      company: 'Unstop' },
  { domain: 'linkedin',     platform: 'LinkedIn',    company: 'LinkedIn' },
  { domain: 'foundit',      platform: 'Foundit',     company: 'Foundit' },
  { domain: 'naukri',       platform: 'Other',       company: 'Naukri' },
  { domain: 'hackerearth',  platform: 'Other',       company: 'HackerEarth' },
  { domain: 'hackerrank',   platform: 'Other',       company: 'HackerRank' },
  { domain: 'devfolio',     platform: 'Other',       company: 'Devfolio' },
  { domain: 'aicte-india',  platform: 'Other',       company: 'AICTE' },
  { domain: 'letsintern',   platform: 'Other',       company: 'LetsIntern' },
  { domain: 'instahyre',    platform: 'Other',       company: 'Instahyre' },
  { domain: 'mettl',        platform: 'Other',       company: 'Mettl' },
  { domain: 'hirevue',      platform: 'Other',       company: 'HireVue' },
];

const detectPlatformAndCompany = (emailFrom) => {
  const lowerFrom = (emailFrom || '').toLowerCase();
  const domainMatch = lowerFrom.match(/@([\w.-]+)/);
  const senderDomain = domainMatch ? domainMatch[1] : '';
  for (const entry of PLATFORM_DOMAINS) {
    if (senderDomain.includes(entry.domain) || lowerFrom.includes(entry.domain)) {
      return { platform: entry.platform, companyFromSender: entry.company, senderDomain };
    }
  }
  let companyFromSender = null;
  if (senderDomain) {
    const parts = senderDomain.split('.');
    const base = parts.length >= 2 ? parts[parts.length - 2] : parts[0];
    const GENERIC = ['gmail', 'yahoo', 'hotmail', 'outlook', 'mail', 'googlemail'];
    if (base && base.length > 2 && !GENERIC.includes(base)) {
      companyFromSender = base.charAt(0).toUpperCase() + base.slice(1);
    }
  }
  return { platform: 'Other', companyFromSender, senderDomain };
};

// ─── Role extraction ──────────────────────────────────────────────────────────
const ROLE_PATTERNS = [
  /(?:software|frontend|backend|full[\s-]?stack|data|machine learning|ml|ai|devops|product|project|mobile|android|ios|cloud|security|qa|sre|sde)\s*(?:engineer|developer|manager|analyst|intern|lead|architect)/i,
  /(?:for the role of|position of|role:|position:)\s*([A-Za-z][a-zA-Z\s]{2,40}?)(?:\s+(?:at|@|in|–|-|,)|$)/i,
  /\b(?:developer|engineer|analyst|manager|designer)\b/i,
  /\bintern\b/i,
];
const extractRoleFromSubject = (subject) => {
  for (const pattern of ROLE_PATTERNS) {
    const match = subject.match(pattern);
    if (match) {
      const role = (match[1] || match[0]).trim();
      if (role.split(/\s+/).length <= 6) return role;
    }
  }
  return null;
};

// ─── Date extraction (multi-strategy) ────────────────────────────────────────
const MONTH_MAP = {
  jan:1, feb:2, mar:3, apr:4, may:5, jun:6,
  jul:7, aug:8, sep:9, oct:10, nov:11, dec:12,
  january:1, february:2, march:3, april:4, june:6,
  july:7, august:8, september:9, october:10, november:11, december:12,
};

/**
 * Try to build a JS Date from parts. If year is missing, use current year
 * (next year if the resulting date is already in the past by > 1 day).
 */
const buildDate = (day, monthName, yearStr, timeStr) => {
  const month = MONTH_MAP[monthName.toLowerCase().slice(0, 3)];
  if (!month) return null;
  const year = yearStr ? parseInt(yearStr, 10) : new Date().getFullYear();
  const hour = timeStr ? parseInt(timeStr, 10) : 0;
  const d = new Date(year, month - 1, parseInt(day, 10), hour, 0, 0);
  if (isNaN(d.getTime())) return null;
  // If no year given and date is >1 day in the past, roll to next year
  if (!yearStr && d < new Date(Date.now() - 86400000)) {
    d.setFullYear(d.getFullYear() + 1);
  }
  return d;
};

/**
 * extractDatesFromText(text) → { assessmentDate, interviewDate, deadline }
 *
 * Scans text for date strings that are preceded by contextual keywords so we
 * can assign them to the right field. Falls back to a bare date scan.
 * All returned values are ISO strings or null.
 */
const extractDatesFromText = (text) => {
  if (!text) return { assessmentDate: null, interviewDate: null, deadline: null };
  const lower = text.toLowerCase();

  // ── Strategy 1: "tomorrow" relative date ─────────────────────────────────
  const tomorrow = /\btomorrow\b/.test(lower) ? new Date(Date.now() + 86400000) : null;

  // ── Strategy 2: Named-month patterns (with optional year / time) ──────────
  // e.g. "25 June", "25 June 2026", "June 25", "June 25, 2026", "25th June at 10:00 AM"
  const NAMED = [
    // "25 June 2026 at 10:00 AM" or "25th June 2026"
    /\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s*,?\s*(\d{4})?\s*(?:at\s*(\d{1,2})(?::\d{2})?\s*(?:am|pm)?)?/gi,
    // "June 25, 2026" or "June 25"
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s*(\d{4})?\b/gi,
  ];

  const namedDates = [];
  for (const re of NAMED) {
    let m;
    while ((m = re.exec(text)) !== null) {
      // Distinguish pattern 1 (day first) vs pattern 2 (month first)
      let d;
      if (/^\d/.test(m[1])) {
        d = buildDate(m[1], m[2], m[3] || null, m[4] || null);
      } else {
        d = buildDate(m[2], m[1], m[3] || null, null);
      }
      if (d) namedDates.push({ date: d, index: m.index, raw: m[0] });
    }
  }

  // ── Strategy 3: Numeric patterns — DD/MM/YYYY, YYYY-MM-DD ────────────────
  const NUMERIC = [
    /\b(\d{4})-(\d{2})-(\d{2})\b/g,   // ISO
    /\b(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})\b/g,  // DD/MM/YY(YY)
  ];
  const numericDates = [];
  for (const re of NUMERIC) {
    let m;
    while ((m = re.exec(text)) !== null) {
      let d;
      if (m[0].includes('-') && m[1].length === 4) {
        // ISO: YYYY-MM-DD
        d = new Date(`${m[1]}-${m[2]}-${m[3]}`);
      } else {
        // DD/MM/YYYY — Indian date format assumption
        const day = parseInt(m[1], 10);
        const mon = parseInt(m[2], 10);
        const yr  = m[3].length === 2 ? 2000 + parseInt(m[3], 10) : parseInt(m[3], 10);
        d = new Date(yr, mon - 1, day);
      }
      if (!isNaN(d.getTime())) numericDates.push({ date: d, index: m.index, raw: m[0] });
    }
  }

  const allDates = [...namedDates, ...numericDates].sort((a, b) => a.index - b.index);

  console.log('[DateExtractor] Raw text (first 300):', text.slice(0, 300));
  console.log('[DateExtractor] Named dates found:', namedDates.map(x => x.raw + ' → ' + x.date.toISOString()));
  console.log('[DateExtractor] Numeric dates found:', numericDates.map(x => x.raw + ' → ' + x.date.toISOString()));

  // ── Strategy 4: Contextual keyword assignment ─────────────────────────────
  // Look for keywords immediately before a date to assign to the right field.
  let assessmentDate = null;
  let interviewDate  = null;
  let deadline       = null;

  const ASSESSMENT_CTX = /(?:assessment|test|coding round|mcq round|aptitude|online qualifier)\s*(?:on|by|at|before|scheduled for|:)?\s*/gi;
  const INTERVIEW_CTX  = /(?:interview|technical interview|hr interview|interview scheduled for|interview on)\s*(?:on|at|:)?\s*/gi;
  const DEADLINE_CTX   = /(?:deadline|last date|last day|due date|apply by|register by|complete before|submit before|close[sd]? on|ends? on|closing date)\s*(?::|is|of)?\s*/gi;

  const assignContextual = (ctxRe, allD, targetGetter, targetSetter) => {
    ctxRe.lastIndex = 0;
    let m;
    while ((m = ctxRe.exec(lower)) !== null) {
      const afterIdx = m.index + m[0].length;
      // Find the nearest date that starts within 60 chars after the keyword
      const closest = allD.find(d => d.index >= afterIdx && d.index - afterIdx < 60);
      if (closest && !targetGetter()) targetSetter(closest.date.toISOString());
    }
  };

  assignContextual(ASSESSMENT_CTX, allDates, () => assessmentDate, v => { assessmentDate = v; });
  assignContextual(INTERVIEW_CTX,  allDates, () => interviewDate,  v => { interviewDate  = v; });
  assignContextual(DEADLINE_CTX,   allDates, () => deadline,       v => { deadline       = v; });

  // ── Strategy 5: Fallback — if "tomorrow" found and no dates assigned yet ──
  if (tomorrow) {
    if (!assessmentDate && /\b(assessment|test)\b/.test(lower)) {
      assessmentDate = tomorrow.toISOString();
      console.log('[DateExtractor] "tomorrow" → assessmentDate:', assessmentDate);
    } else if (!interviewDate && /\binterview\b/.test(lower)) {
      interviewDate = tomorrow.toISOString();
      console.log('[DateExtractor] "tomorrow" → interviewDate:', interviewDate);
    } else if (!deadline) {
      deadline = tomorrow.toISOString();
      console.log('[DateExtractor] "tomorrow" → deadline:', deadline);
    }
  }

  // ── Strategy 6: Unassigned dates — assign by classification context ───────
  // If we found dates but context keywords didn't match, use the first date
  // for the most-likely field based on what's still null.
  if (allDates.length > 0 && !assessmentDate && !interviewDate && !deadline) {
    deadline = allDates[0].date.toISOString();
    console.log('[DateExtractor] Uncontextualised date → deadline:', deadline);
  }

  console.log('[DateExtractor] Parsed dates:', { assessmentDate, interviewDate, deadline });
  return { assessmentDate, interviewDate, deadline };
};

// ─── Noise guard (subject-only) ───────────────────────────────────────────────
const NOISE_SUBJECT_PATTERNS = [
  /\botp\b/i, /\bone.?time.?password\b/i, /\bverification code\b/i,
  /\bsecurity alert\b/i, /\bsuspicious (sign.?in|activity|login)\b/i,
  /\bunusual (sign.?in|activity)\b/i, /\bnew sign.?in\b/i,
  /\bpassword reset\b/i, /\baccount recovery\b/i,
  /\byour (transaction|payment|order|invoice|bill|statement)\b/i,
  /\b(order|shipment|delivery|package)\s+(confirmed|shipped|delivered|placed|out for|update)\b/i,
  /\bpayment (received|successful|failed|due|reminder)\b/i,
  /\bsubscription (renewal|expired|cancelled)\b/i,
  /\brecharge (successful|done|failed)\b/i,
];
const SHOPPING_BRANDS = /\b(amazon|flipkart|swiggy|zomato|blinkit|meesho|myntra)\b/i;
const CAREER_SUBJECT_SIGNALS = [
  'interview', 'internship', 'offer', 'assessment', 'hired', 'hiring',
  'recruitment', 'job', 'application', 'shortlisted', 'selected',
  'hackathon', 'competition', 'opportunity', 'placement', 'test',
];
const isNoiseSubject = (subject) => {
  if (NOISE_SUBJECT_PATTERNS.some(p => p.test(subject))) return true;
  if (SHOPPING_BRANDS.test(subject)) {
    const lower = subject.toLowerCase();
    if (!CAREER_SUBJECT_SIGNALS.some(s => lower.includes(s))) return true;
  }
  return false;
};

// ─── Classification ───────────────────────────────────────────────────────────
const classify = (text, subject) => {
  // 1. Rejection
  if (
    text.includes('regret to inform') || text.includes('not been selected') ||
    text.includes('not selected') || text.includes('we will not be moving forward') ||
    text.includes('not shortlisted') || text.includes('application unsuccessful') ||
    text.includes('we regret') || text.includes('unfortunately we') ||
    text.includes('unsuccessful application')
  ) return { classification: 'rejection', status: 'Rejected', confidence: 0.85, matchedRule: 'rejection' };

  // 2. Offer
  if (
    text.includes('offer letter') || text.includes('employment offer') ||
    text.includes('job offer') || text.includes('we are pleased to offer') ||
    text.includes('selected for the position') || text.includes('selected for the role') ||
    text.includes('selected for the internship') ||
    text.includes('congratulations, you are selected') ||
    text.includes('congratulations! you are selected') ||
    text.includes('congratulations you are selected') ||
    (text.includes('you have been selected') && text.includes('offer'))
  ) return { classification: 'offer', status: 'Offer', confidence: 0.9, matchedRule: 'offer' };

  // 3. Interview
  if (
    text.includes('interview scheduled') || text.includes('interview invitation') ||
    text.includes('interview invite') || text.includes('invited for an interview') ||
    text.includes('invited for interview') || text.includes('schedule your interview') ||
    text.includes('schedule an interview') || text.includes('interview slot') ||
    text.includes('interview round') || text.includes('interview confirmed') ||
    text.includes('your interview is') || text.includes('your interview has been') ||
    text.includes('technical interview') || text.includes('hr interview') ||
    text.includes('interview scheduled for')
  ) return { classification: 'interview', status: 'Interview', confidence: 0.85, matchedRule: 'interview' };

  // 4. Assessment
  if (
    text.includes('assessment assigned') || text.includes('online assessment') ||
    text.includes('online test') || text.includes('coding test') ||
    text.includes('coding challenge') || text.includes('coding round') ||
    text.includes('online qualifier') || text.includes('mcq round') ||
    text.includes('aptitude test') || text.includes('hackerearth test') ||
    text.includes('hackerrank test') || text.includes('mettl test') ||
    text.includes('assessment link') || text.includes('test link') ||
    text.includes('complete the test') || text.includes('complete the assessment') ||
    text.includes('complete your assessment') || text.includes('complete your test') ||
    text.includes('shortlisted for the test') || text.includes('shortlisted for assessment') ||
    text.includes('take the test') || text.includes('take the assessment') ||
    subject.toLowerCase().includes('assessment')
  ) return { classification: 'assessment', status: 'Assessment', confidence: 0.85, matchedRule: 'assessment' };

  // 5. Confirmation — ONLY genuine job/internship applications
  //
  // GUARD: If the text contains competition/hackathon/event registration signals,
  // these phrases mean "you registered for an event", NOT "you applied for a job".
  // In that case skip confirmation and fall through to opportunity.
  const isEventRegistration =
    text.includes('hackathon') ||
    text.includes('competition') ||
    text.includes('buildathon') ||
    text.includes('reimagining') ||
    text.includes('event registration') ||
    text.includes('competition registration') ||
    text.includes('hackathon registration') ||
    text.includes('urban mobility') ||
    // Generic: "registered for <event>" pattern
    /registered (?:successfully )?for\b/.test(text) ||
    /registration initiated/.test(text) ||
    /registration for\b/.test(text);

  if (!isEventRegistration) {
    if (
      // Genuine application-specific phrases ONLY
      text.includes('application received') ||
      text.includes('your application status') ||
      text.includes('application status has changed') ||
      text.includes('application under review') ||
      text.includes('thank you for applying') ||
      text.includes('thanks for applying') ||
      text.includes('successfully applied') ||
      text.includes('applied successfully') ||
      text.includes('candidate application') ||
      text.includes('application confirmed') ||
      text.includes('application submitted') ||
      text.includes('your application is confirmed') ||
      text.includes('your application has been received') ||
      text.includes('your application has been submitted') ||
      text.includes('your application has been sent')
    ) {
      return { classification: 'confirmation', status: 'Applied', confidence: 0.85, matchedRule: 'confirmation:application' };
    }
  }

  // Phrases that are ONLY confirmation when NOT an event/hackathon context
  if (!isEventRegistration) {
    if (
      text.includes('successfully registered') ||
      text.includes('registered successfully') ||
      text.includes('registration confirmed') ||
      text.includes('registration successful') ||
      text.includes('registration complete') ||
      text.includes('your registration is confirmed') ||
      text.includes('successfully submitted')
    ) {
      return { classification: 'confirmation', status: 'Applied', confidence: 0.85, matchedRule: 'confirmation:registration' };
    }
  }

  // 6. Opportunity
  const lowerSubject = subject.toLowerCase();
  const opportunityKeywords = [
    'hackathon','buildathon','competition','register now','apply now',
    'register before','registration closes','registration open',
    'last date to register','last day to apply','deadline to register','deadline to apply',
    'registration initiated','registered for','registered successfully',
    'registration confirmed','confirmation pending',
    'internship','internship opportunity','vacancy','vacancies',
    'hiring','recruitment','job opening','job opportunity','career opportunity',
    'new opportunity','opportunity for you','recommended jobs','recommended internships',
    'job alert','new job','new internship','open position','open role',
    'campus recruitment','placement drive','placement opportunity',
    'we are hiring','we are looking for','career fair','job fair',
    'walk-in','walkin','placement','win $','win usd','prize pool',
    'cash prize','win up to','& win','and win','challenge','sprint',
    'apply here','apply today','register today','register here',
  ];
  const matchedKeyword = opportunityKeywords.find(kw => text.includes(kw) || lowerSubject.includes(kw));
  if (matchedKeyword) {
    return { classification: 'opportunity', status: null, confidence: 0.75, matchedRule: `opportunity:${matchedKeyword}` };
  }

  return { classification: 'other', status: null, confidence: 0.0, matchedRule: 'no-match' };
};

// ─── Main exported function ───────────────────────────────────────────────────
const extractOpportunityData = (emailSubject, emailBody, emailFrom, emailSnippet) => {
  const subject   = emailSubject  || '';
  const rawBody   = emailBody     || '';
  const from      = emailFrom     || '';
  const snippet   = emailSnippet  || '';
  const cleanBody = stripHtml(rawBody).slice(0, 4000);

  // Combined text for classification (subject + body)
  const combinedText = `${subject} ${cleanBody}`.toLowerCase();

  console.log('=================================');
  console.log('SUBJECT:', subject);
  console.log('FROM:', from);
  console.log('BODY LENGTH:', rawBody?.length ?? 0);
  console.log('TEXT:', combinedText.substring(0, 500));

  if (isNoiseSubject(subject)) {
    console.log('[CLASSIFIER] Matched rule: NOISE-SUBJECT → skipping');
    return {
      classification: 'other', company: null, role: null, type: null,
      status: null, platform: 'Other', deadline: null,
      assessmentDate: null, interviewDate: null, nextAction: null,
      confidence: 0.0, matchedRule: 'noise',
    };
  }

  const { classification, status, confidence, matchedRule } = classify(combinedText, subject);
  console.log('[CLASSIFIER]', subject, '=>', status, matchedRule);
  console.log('[CLASSIFIER] Classification:', classification, '| confidence:', confidence);

  const { platform, companyFromSender } = detectPlatformAndCompany(from);

  let company = companyFromSender;
  if (!company) {
    const cm = subject.match(/^([A-Z][a-zA-Z0-9\s&.,\-]{1,40}?)\s+(?:is hiring|recruitment|internship|assessment|interview|offer|challenge|hackathon|competition)/i);
    if (cm) company = cm[1].trim();
  }

  const role = extractRoleFromSubject(subject);

  let type = 'Internship';
  if (combinedText.includes('hackathon') || combinedText.includes('buildathon')) type = 'Hackathon';
  else if (combinedText.includes('competition')) type = 'Competition';
  else if ((combinedText.includes('full-time') || combinedText.includes('fte') || combinedText.includes('full time')) && !combinedText.includes('intern')) type = 'Job';
  else if ((combinedText.includes('engineer') || combinedText.includes('developer') || combinedText.includes('analyst') || combinedText.includes('manager')) && !combinedText.includes('intern')) type = 'Job';

  // ── Date extraction: run on body + snippet + subject, merge results ───────
  // Priority: body > snippet > subject (body has most detail)
  const fullText = `${cleanBody}\n${snippet}\n${subject}`;
  const { assessmentDate, interviewDate, deadline } = extractDatesFromText(fullText);

  // Override: if classification tells us which date field to use, force it
  let finalAssessmentDate = assessmentDate;
  let finalInterviewDate  = interviewDate;
  let finalDeadline       = deadline;

  // If only one date found and no contextual keyword assigned it, force to the
  // classification-appropriate field
  const anyDate = assessmentDate || interviewDate || deadline;
  if (anyDate && !assessmentDate && !interviewDate && !deadline) {
    if (classification === 'assessment')     finalAssessmentDate = anyDate;
    else if (classification === 'interview') finalInterviewDate  = anyDate;
    else                                      finalDeadline       = anyDate;
  } else if (anyDate && classification === 'assessment' && !assessmentDate) {
    finalAssessmentDate = anyDate;
    finalDeadline = null;
  } else if (anyDate && classification === 'interview' && !interviewDate) {
    finalInterviewDate = anyDate;
    finalDeadline = null;
  }

  console.log('[DATE DEBUG] assessmentDate:', finalAssessmentDate);
  console.log('[DATE DEBUG] interviewDate:', finalInterviewDate);
  console.log('[DATE DEBUG] deadline:', finalDeadline);

  let nextAction = null;
  if      (classification === 'assessment')   nextAction = 'Complete the online assessment before the deadline.';
  else if (classification === 'interview')    nextAction = 'Prepare and attend the scheduled interview.';
  else if (classification === 'offer')        nextAction = 'Review the offer letter and respond by the deadline.';
  else if (classification === 'confirmation') nextAction = 'Track your application status for next steps.';
  else if (classification === 'opportunity')  nextAction = 'Review and apply if interested.';

  const result = {
    classification,
    company:        company || null,
    role:           role    || null,
    type, status, platform,
    deadline:       finalDeadline,
    assessmentDate: finalAssessmentDate,
    interviewDate:  finalInterviewDate,
    nextAction, confidence, matchedRule,
  };

  console.log('[CLASSIFICATION]', result.classification);
  console.log('[STATUS]',         result.status);
  console.log('[COMPANY]',        result.company);
  console.log('[ROLE]',           result.role);
  console.log('[MATCHED RULE]',   result.matchedRule);

  return result;
};

module.exports = { extractOpportunityData, extractDatesFromText, stripHtml };
