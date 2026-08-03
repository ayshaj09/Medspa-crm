import mongoose from 'mongoose';

const { Schema } = mongoose;

const APPOINTMENT_STATUSES = [
  'scheduled',
  'confirmed',
  'in_progress',
  'completed',
  'cancelled',
  'no_show',
];

const appointmentSchema = new Schema(
  {
    workspaceId: {
      type: Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    patientId: {
      type: Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
      index: true,
    },
    practitionerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    serviceId: {
      type: Schema.Types.ObjectId,
      ref: 'Service',
      required: true,
    },
    startTime: { type: Date, required: true },
    endTime: { type: Date, required: true },
    status: {
      type: String,
      enum: APPOINTMENT_STATUSES,
      default: 'scheduled',
      required: true,
    },
    notes: { type: String, default: '' },
    cancellationReason: String,
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    remindersSent: [
      {
        type: { type: String, enum: ['email', 'sms'] },
        sentAt: Date,
      },
    ],
  },
  { timestamps: true }
);

// Fast lookups for calendar rendering & conflict checks
appointmentSchema.index({ workspaceId: 1, startTime: 1 });
appointmentSchema.index({ workspaceId: 1, practitionerId: 1, startTime: 1 });
appointmentSchema.index({ workspaceId: 1, patientId: 1, startTime: -1 });
appointmentSchema.index({ workspaceId: 1, status: 1 });

appointmentSchema.pre('validate', function preValidate(next) {
  if (this.startTime && this.endTime && this.endTime <= this.startTime) {
    next(new Error('endTime must be after startTime'));
    return;
  }
  next();
});

export const APPOINTMENT_STATUS_VALUES = APPOINTMENT_STATUSES;
export default mongoose.model('Appointment', appointmentSchema);
