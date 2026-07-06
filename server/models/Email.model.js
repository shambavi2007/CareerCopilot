const mongoose = require('mongoose');

const emailSchema = new mongoose.Schema(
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
    },

    gmailMessageId: { type: String, unique: true, required: true },
    threadId: { type: String },

    from: { type: String },
    subject: { type: String },
    receivedAt: { type: Date },
    snippet: { type: String },

    classification: {
      type: String,
      enum: ['confirmation', 'assessment', 'interview', 'offer', 'rejection', 'opportunity', 'reminder', 'other'],
      default: 'other',
    },

    extracted: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },

    processed: { type: Boolean, default: false },
    processingError: { type: String },
  },
  { timestamps: true }
);

emailSchema.set('toJSON', { transform: (_d, ret) => { delete ret.__v; return ret; } });

module.exports = mongoose.model('Email', emailSchema);
