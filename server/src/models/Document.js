const mongoose = require('mongoose');
const { Schema } = mongoose;

const CATEGORIES = ['invoice', 'contract', 'policy', 'form', 'report', 'other'];
const STATUSES = ['draft', 'in_review', 'approved', 'rejected'];

const documentSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 150 },
    originalName: { type: String, required: true },
    storedName: { type: String, required: true }, // random file name on disk
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    category: { type: String, enum: CATEGORIES, default: 'other', index: true },
    tags: [{ type: String, trim: true, maxlength: 30 }],
    summary: { type: String, default: '' },
    extractedFields: [{ _id: false, key: { type: String, trim: true, maxlength: 80 }, value: { type: String, trim: true, maxlength: 500 } }],
    fieldsVerified: { type: Boolean, default: false }, // a human confirmed the AI-extracted fields
    text: { type: String, select: false }, // full extracted text (used for AI Q&A)
    wordCount: { type: Number, default: 0 },
    aiStatus: { type: String, enum: ['pending', 'done', 'failed', 'skipped'], default: 'pending' },
    aiError: String,
    status: { type: String, enum: STATUSES, default: 'draft', index: true },
    submittedAt: Date,
    reviewer: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewNote: String,
    reviewedAt: Date,
    sharedWith: [
      {
        _id: false,
        user: { type: Schema.Types.ObjectId, ref: 'User' },
        permission: { type: String, enum: ['view', 'comment'], default: 'view' },
        sharedAt: { type: Date, default: Date.now },
        expiresAt: Date, // optional share expiry
      },
    ],
  },
  { timestamps: true, optimisticConcurrency: true } // concurrent edits raise a VersionError -> 409
);

documentSchema.statics.CATEGORIES = CATEGORIES;
documentSchema.statics.STATUSES = STATUSES;

module.exports = mongoose.model('Document', documentSchema);
