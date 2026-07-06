/**
 * middleware/ai.service.js
 * Re-exports the rule-based classifier from services/ai.service.js.
 * Kept here so any legacy imports from middleware still resolve.
 * No Gemini dependency.
 */
module.exports = require('../services/ai.service');
