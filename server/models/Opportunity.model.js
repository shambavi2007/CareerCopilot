const mongoose = require('mongoose');

const opportunitySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    company: { type: String, required: [true, 'Company is required'], trim: true },
    role: { type: String, required: [true, 'Role is required'], trim: true },

    type: {
      type: String,
      enum: ['Internship', 'Hackathon', 'Competition', 'Job'],
      default: 'Internship',
    },

    platform: {
      type: String,
      enum: ['Internshala', 'LinkedIn', 'Unstop', 'Foundit', 'Company Portal', 'Other'],
      default: 'Other',
    },

    status: {
      type: String,
      // 'Opportunity' = unactioned lead (classification === 'opportunity')
      // null is stored as undefined/absent; schema allows it by not marking required
      enum: ['Applied', 'Assessment', 'Interview', 'Offer', 'Rejected', 'Withdrawn', 'Opportunity', null],
      default: null,   // NO automatic fallback — parser.service.js sets this explicitly
    },

    nextAction: { type: String },
    deadline: { type: Date },
    assessmentDate: { type: Date },
    interviewDate: { type: Date },
    offerDeadline: { type: Date },

    notes: { type: String },
    urgent: { type: Boolean, default: false },

    // Marks records inserted by seed-demo.js for easy cleanup.
    // Never set on real Gmail-synced opportunities.
    isDemo: { type: Boolean, default: false, index: true },

    sourceEmailIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Email' }],
  },
  { timestamps: true }
);

// Compound index to find existing opportunity by user+company+role
opportunitySchema.index({ userId: 1, company: 1, role: 1 });

opportunitySchema.set('toJSON', { transform: (_d, ret) => { delete ret.__v; return ret; } });

module.exports = mongoose.model('Opportunity', opportunitySchema);
