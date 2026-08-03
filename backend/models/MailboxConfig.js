import mongoose from 'mongoose';

const { Schema } = mongoose;

const mailboxConfigSchema = new Schema(
  {
    workspaceId: {
      type: Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    fromName: String,
    fromEmail: { type: String, lowercase: true, trim: true },
    smtpHost: { type: String, required: true },
    smtpPort: { type: Number, required: true, default: 587 },
    smtpUser: { type: String, required: true },
    // Store only encrypted ciphertext; encryption/decryption handled at the application layer
    smtpPassEncrypted: { type: String, required: true, select: false },
    useTLS: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
    lastTestedAt: Date,
    lastTestStatus: {
      type: String,
      enum: ['success', 'failed', 'untested'],
      default: 'untested',
    },
  },
  { timestamps: true }
);

mailboxConfigSchema.index({ workspaceId: 1, userId: 1 }, { unique: true });

export default mongoose.model('MailboxConfig', mailboxConfigSchema);
