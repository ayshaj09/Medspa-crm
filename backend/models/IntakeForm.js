import mongoose from 'mongoose';

const { Schema } = mongoose;

const intakeQuestionSchema = new Schema(
  {
    questionId: { type: String, required: true },
    label: { type: String, required: true },
    type: {
      type: String,
      enum: ['text', 'textarea', 'number', 'date', 'select', 'multiselect', 'checkbox', 'signature'],
      required: true,
    },
    options: [String], // for select / multiselect
    isRequired: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
    helpText: String,
  },
  { _id: false }
);

const intakeFormSchema = new Schema(
  {
    workspaceId: {
      type: Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    formTitle: { type: String, required: true, trim: true },
    description: String,
    intakeSchema: {
      type: [intakeQuestionSchema],
      default: [],
    },
    assignedSequenceId: {
      type: Schema.Types.ObjectId,
      ref: 'MarketingSequence',
      default: null,
    },
    isActive: { type: Boolean, default: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

intakeFormSchema.index({ workspaceId: 1, isActive: 1 });

export default mongoose.model('IntakeForm', intakeFormSchema);
