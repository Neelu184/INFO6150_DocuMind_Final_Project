const mongoose = require('mongoose');
const { Schema } = mongoose;

// Audit trail of important actions (shown to admins).
const activitySchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    action: { type: String, required: true, index: true }, // e.g. document.upload
    targetType: String,
    targetId: Schema.Types.ObjectId,
    targetLabel: String,
    meta: Schema.Types.Mixed,
    ip: String,
  },
  { timestamps: true }
);

module.exports = mongoose.model('Activity', activitySchema);
