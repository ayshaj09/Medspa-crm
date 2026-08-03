import mongoose from 'mongoose';

const { Schema } = mongoose;

const productUsedSchema = new Schema(
  {
    productName: { type: String, required: true },
    lotNumber: String,
    quantity: Number,
    unit: String, // e.g. 'mL', 'units', 'vials'
  },
  { _id: false }
);

const imageEntrySchema = new Schema(
  {
    url: { type: String, required: true },
    type: { type: String, enum: ['before', 'after'], required: true },
    uploadedAt: { type: Date, default: Date.now },
    caption: String,
  },
  { _id: false }
);

const treatmentRecordSchema = new Schema(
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
    appointmentId: {
      type: Schema.Types.ObjectId,
      ref: 'Appointment',
      required: true,
      index: true,
    },
    practitionerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    treatmentNotes: { type: String, default: '' },
    prescriptions: [
      {
        medicationName: String,
        dosage: String,
        instructions: String,
      },
    ],
    productsUsed: [productUsedSchema],
    beforeAfterImages: [imageEntrySchema],
    vitalSigns: {
      type: Map,
      of: Schema.Types.Mixed,
      default: () => new Map(),
    },
    followUpRecommendedAt: Date,
    signedOffAt: Date,
  },
  { timestamps: true }
);

treatmentRecordSchema.index({ workspaceId: 1, patientId: 1, createdAt: -1 });
treatmentRecordSchema.index({ workspaceId: 1, appointmentId: 1 });

export default mongoose.model('TreatmentRecord', treatmentRecordSchema);
