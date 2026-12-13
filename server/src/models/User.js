const mongoose = require('mongoose');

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

module.exports = mongoose.model('User', userSchema);
