const Opportunity = require('../models/Opportunity.model');
const asyncHandler = require('../utils/asyncHandler');
const { success, error } = require('../utils/apiResponse');

// GET /api/opportunities
const getAll = asyncHandler(async (req, res) => {
  const { status, type, platform, urgent } = req.query;

  const filter = { userId: req.user._id };

  if (status) {
    // Explicit status filter — return exactly those records
    filter.status = status;
  } else {
    // No filter — return all meaningful records EXCEPT Withdrawn and null-status
    // 'Withdrawn' records are hidden from the main list (they still exist in DB)
    // null-status records are schema artefacts from before the default:null fix
    filter.status = { $nin: ['Withdrawn', null] };
  }

  if (type)     filter.type     = type;
  if (platform) filter.platform = platform;
  if (urgent !== undefined) filter.urgent = urgent === 'true';

  // Debug logs
  const opportunities = await Opportunity.find(filter)
    .populate('sourceEmailIds', 'subject receivedAt snippet classification')
    .sort({ updatedAt: -1 });

  console.log('Applied Opportunities:',
    opportunities.filter(o => o.status === 'Applied').map(o => ({ company: o.company, role: o.role, status: o.status }))
  );
  console.log('Withdrawn Opportunities:',
    opportunities.filter(o => o.status === 'Withdrawn').map(o => ({ company: o.company, role: o.role, status: o.status }))
  );

  return success(res, { opportunities });
});

// GET /api/opportunities/stats/summary
// Must be defined BEFORE /:id to avoid "stats" being treated as an id
const getSummary = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  // ── Per-status counts ─────────────────────────────────────────────────────
  // Each countDocuments call uses the SAME { userId, status: X } filter that
  // getAll() uses when called with ?status=X — guaranteeing the numbers match.
  // Withdrawn records are excluded from all counts (they have status='Withdrawn').
  const [
    appliedCount,
    assessmentCount,
    interviewCount,
    offerCount,
    rejectedCount,
    opportunityCount,
    withdrawnCount,
  ] = await Promise.all([
    Opportunity.countDocuments({ userId, status: 'Applied' }),
    Opportunity.countDocuments({ userId, status: 'Assessment' }),
    Opportunity.countDocuments({ userId, status: 'Interview' }),
    Opportunity.countDocuments({ userId, status: 'Offer' }),
    Opportunity.countDocuments({ userId, status: 'Rejected' }),
    Opportunity.countDocuments({ userId, status: 'Opportunity' }),
    Opportunity.countDocuments({ userId, status: 'Withdrawn' }),
  ]);

  // ── Debug logs (exact format requested) ────────────────────────────────────
  console.log('Applied Count:', appliedCount);
  const appliedRecords = await Opportunity.find({ userId, status: 'Applied' })
    .select('company role status');
  console.log('Applied Records:', appliedRecords);

  const withdrawnRecords = await Opportunity.find({ userId, status: 'Withdrawn' })
    .select('company role status');
  console.log('Withdrawn Count:', withdrawnCount);
  console.log('Withdrawn Records:', withdrawnRecords);

  const byStatus = {
    Applied:    appliedCount,
    Assessment: assessmentCount,
    Interview:  interviewCount,
    Offer:      offerCount,
    Rejected:   rejectedCount,
  };

  // total = Applied count — matches the "Applied" tab filter exactly
  const total = appliedCount;

  // Upcoming dates in the next 7 days
  const now      = new Date();
  const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const [upcomingAssessments, upcomingInterviews] = await Promise.all([
    Opportunity.countDocuments({ userId, status: { $ne: 'Withdrawn' }, assessmentDate: { $gte: now, $lte: nextWeek } }),
    Opportunity.countDocuments({ userId, status: { $ne: 'Withdrawn' }, interviewDate:  { $gte: now, $lte: nextWeek } }),
  ]);

  const urgentCount = await Opportunity.countDocuments({ userId, urgent: true, status: { $ne: 'Withdrawn' } });

  console.log('[Stats Summary]', { total, byStatus, withdrawn: withdrawnCount, totalLeads: opportunityCount, urgent: urgentCount });

  return success(res, {
    total,
    totalLeads:  opportunityCount,
    withdrawn:   withdrawnCount,
    byStatus,
    urgent:      urgentCount,
    thisWeek: {
      assessments: upcomingAssessments,
      interviews:  upcomingInterviews,
    },
  });
});

// GET /api/opportunities/:id
const getOne = asyncHandler(async (req, res) => {
  const opp = await Opportunity.findOne({ _id: req.params.id, userId: req.user._id })
    .populate('sourceEmailIds', 'subject receivedAt snippet classification extracted');

  if (!opp) return error(res, 'Opportunity not found.', 404);
  return success(res, { opportunity: opp });
});

// PATCH /api/opportunities/:id
const update = asyncHandler(async (req, res) => {
  const ALLOWED = ['status', 'nextAction', 'deadline', 'notes', 'assessmentDate', 'interviewDate', 'urgent'];
  const updates = {};
  ALLOWED.forEach(field => {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  });

  const opp = await Opportunity.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id },
    updates,
    { new: true, runValidators: true }
  );

  if (!opp) return error(res, 'Opportunity not found.', 404);
  return success(res, { opportunity: opp }, 'Opportunity updated.');
});

// DELETE /api/opportunities/:id
const remove = asyncHandler(async (req, res) => {
  const opp = await Opportunity.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
  if (!opp) return error(res, 'Opportunity not found.', 404);
  return success(res, null, 'Opportunity deleted.');
});

module.exports = { getAll, getOne, update, remove, getSummary };
