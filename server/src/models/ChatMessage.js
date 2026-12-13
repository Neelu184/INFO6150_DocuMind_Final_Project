const mongoose = require('mongoose');
const { Schema } = mongoose;

const chatMessageSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    document: { type: Schema.Types.ObjectId, ref: 'Document', default: null, index: true }, // null = workspace-wide chat
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true },
    sources: [{ _id: false, documentId: Schema.Types.ObjectId, title: String, snippet: String }],
  },
  { timestamps: true }
);

module.exports = mongoose.model('ChatMessage', chatMessageSchema);
