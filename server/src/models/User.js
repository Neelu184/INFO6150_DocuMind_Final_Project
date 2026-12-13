const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

// bcrypt work factor: 12 rounds is ~250 ms per hash, slow enough to resist brute force.
const SALT_ROUNDS = 12;

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required'], trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: [true, 'Email is required'], unique: true, lowercase: true, trim: true },
    password: { type: String, select: false }, // bcrypt hash; absent for Google-only accounts
    googleId: { type: String, index: true, sparse: true },
    avatar: String,
    role: { type: String, enum: ['admin', 'manager', 'employee'], default: 'employee' },
    department: { type: String, trim: true, maxlength: 80 },
    isActive: { type: Boolean, default: true },
    lastLoginAt: Date,
  },
  {
    timestamps: true,
    toJSON: { transform: (_doc, ret) => { delete ret.password; delete ret.__v; return ret; } },
  }
);

// Hash the password whenever it is set or changed (register, admin create, password change).
userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password') || !this.password) return;
  this.password = await bcrypt.hash(this.password, SALT_ROUNDS);
});

// Compare a plain-text candidate with the stored hash. The query must select('+password').
userSchema.methods.comparePassword = function comparePassword(candidate) {
  if (!this.password) return Promise.resolve(false); // Google-only account
  return bcrypt.compare(candidate, this.password);
};

module.exports = mongoose.model('User', userSchema);
