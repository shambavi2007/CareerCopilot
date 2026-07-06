const mongoose = require('mongoose');

/**
 * Notification — records every WhatsApp message sent so we never
 * send the same reminder twice for the same event.
 *
 * Dedup key: (userId, opportunityId, eventType)
 *   eventType: 'assessment' | 'interview' | 'deadline' | 'test' | 'manual'
 *   sentDate : ISO date string truncated to YYYY-MM-DD (for tracking, not dedup)
 */
const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    opportunityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Opportunity',
      default: null,
    },
    phoneNumber: { type: String, required: true },
    eventType: {
      type: String,
      enum: ['assessment', 'interview', 'deadline', 'test', 'manual'],
      required: true,
    },
    // YYYY-MM-DD — recorded for audit/history, not used for dedup
    sentDate: { type: String, required: false, default: () => new Date().toISOString().slice(0, 10) },
    message:  { type: String, required: true },
    status:   { type: String, enum: ['sent', 'failed'], default: 'sent' },
    twilioSid: { type: String, default: null },
    error:    { type: String, default: null },
  },
  { timestamps: true }
);

// Unique index that enforces one notification per (user, opportunity, eventType)
notificationSchema.index(
  { userId: 1, opportunityId: 1, eventType: 1 },
  { unique: true, sparse: true }
);

notificationSchema.set('toJSON', { transform: (_d, ret) => { delete ret.__v; return ret; } });

module.exports = mongoose.model('Notification', notificationSchema);
