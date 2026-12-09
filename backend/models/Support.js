import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema({
  authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  authorName: { type: String, required: true },
  authorRole: String,
  fromStaff: { type: Boolean, required: true },
  body: { type: String, required: true, maxlength: 2000 },
  createdAt: { type: Date, required: true }
});

const supportSchema = new mongoose.Schema({
  userId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  username: { 
    type: String, 
    required: true 
  },
  title: { 
    type: String, 
    required: true,
    maxlength: 100
  },
  description: { 
    type: String, 
    required: true,
    maxlength: 1000
  },
  status: {
    type: String,
    enum: ['open', 'in-progress', 'closed'],
    default: 'open'
  },
  type: {
    type: String,
    enum: ['bug', 'enhancement'],
    required: true
  },
  messages: [messageSchema],
  lastMessageAt: Date,
  ownerVersion: Number,
  ownerReadVersion: Number,
  staffVersion: Number,
  staffReadVersion: Number
}, { timestamps: true });

supportSchema.index({ userId: 1, lastMessageAt: -1, createdAt: -1, _id: -1 });
supportSchema.index({ lastMessageAt: -1, createdAt: -1, _id: -1 });

export default mongoose.model('Support', supportSchema);
