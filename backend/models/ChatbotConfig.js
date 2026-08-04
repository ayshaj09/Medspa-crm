import mongoose from 'mongoose';

const { Schema } = mongoose;

const chatbotConfigSchema = new Schema(
  {
    workspaceId: {
      type: Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      unique: true,
      index: true,
    },
    botName: { type: String, default: 'Ava', trim: true },
    welcomeMessage: {
      type: String,
      default: "Hi there! I'm here to help with any questions about our treatments, pricing, or availability. What can I help you with today?",
    },
    // Optional free-text clinic voice/tone guidance, appended to the base system prompt
    toneInstructions: { type: String, default: '' },
    // Extra facts the bot should know (financing options, parking, cancellation policy, etc.)
    knowledgeNotes: { type: String, default: '' },
    triggerKeywords: {
      type: [String],
      default: ['book', 'appointment', 'schedule', 'price', 'cost', 'availability'],
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model('ChatbotConfig', chatbotConfigSchema);
