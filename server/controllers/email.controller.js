const Email = require('../models/Email.model');
const asyncHandler = require('../utils/asyncHandler');
const { success, error } = require('../utils/apiResponse');

// GET /api/emails
const getAll = asyncHandler(async (req, res) => {
  const { opportunityId, classification } = req.query;
  const filter = { userId: req.user._id };
  if (opportunityId) filter.opportunityId = opportunityId;
  if (classification) filter.classification = classification;
  const emails = await Email.find(filter).sort({ receivedAt: -1 });
  return success(res, { emails });
});

// GET /api/emails/opportunities — Feed: career emails not tied to a tracked application
const getOpportunityFeed = asyncHandler(async (req, res) => {
  const emails = await Email.find({
    userId: req.user._id,
    classification: 'opportunity',
  }).sort({ receivedAt: -1 }).limit(50);
  return success(res, { emails });
});

// GET /api/emails/:id
const getOne = asyncHandler(async (req, res) => {
  const email = await Email.findOne({ _id: req.params.id, userId: req.user._id });
  if (!email) return error(res, 'Email not found.', 404);
  return success(res, { email });
});

module.exports = { getAll, getOpportunityFeed, getOne };
