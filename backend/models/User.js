import mongoose from 'mongoose';

const { Schema } = mongoose;

const ROLES = ['owner', 'admin', 'practitioner', 'receptionist'];
const DUTY_STATUSES = ['available', 'in_treatment', 'on_break'];

const userSchema = new Schema(
  {
    workspaceId: {
      type: Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ROLES,
      default: 'receptionist',
      required: true,
    },
    isActive: { type: Boolean, default: true },
    branch: { type: String, trim: true, default: '' },
    phone: String,
    avatarUrl: String,
    lastLoginAt: Date,
    // Front desk's live duty board - who's on shift and where, for today.
    // Not historical (no log of past shifts), just current status.
    dutyStatus: {
      type: String,
      enum: DUTY_STATUSES,
      default: 'available',
    },
    assignedRoom: { type: String, trim: true, default: '' },
    // Practitioner-specific scheduling attributes
    workingHours: [
      {
        dayOfWeek: { type: Number, min: 0, max: 6 },
        startTime: String,
        endTime: String,
      },
    ],
  },
  { timestamps: true }
);

// Email must be unique per workspace, not globally (multi-tenant safe)
userSchema.index({ workspaceId: 1, email: 1 }, { unique: true });
userSchema.index({ workspaceId: 1, role: 1 });

export const USER_ROLES = ROLES;
export const DUTY_STATUS_VALUES = DUTY_STATUSES;
export default mongoose.model('User', userSchema);
