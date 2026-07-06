const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required'], trim: true },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: { type: String, default: null }, // null for Google OAuth users
    avatar: { type: String },

    gmail: {
      connected: { type: Boolean, default: false },
      accessToken: { type: String },
      refreshToken: { type: String },
      tokenExpiry: { type: Date },
      syncedEmail: { type: String },
      lastSyncedAt: { type: Date },
    },

    notifications: {
      whatsapp: { type: Boolean, default: false },
      whatsappNumber: { type: String },
      summaryFrequency: {
        type: String,
        enum: ['daily', 'every2days', 'weekly'],
        default: 'daily',
      },
    },
  },
  { timestamps: true }
);

// Hash password before save (only if modified)
userSchema.pre('save', async function (next) {
  if (!this.isModified('password') || !this.password) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// Compare plain password to hash
userSchema.methods.comparePassword = function (plain) {
  return bcrypt.compare(plain, this.password);
};

// Never return password in JSON responses
userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.password;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('User', userSchema);
