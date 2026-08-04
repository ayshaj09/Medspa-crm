import { Service, ChatbotConfig } from '../models/index.js';

/**
 * GET /api/public/:workspaceSubdomain/config
 * Public, read-only bootstrap data for the booking widget: clinic branding,
 * active services (so the intake form can render real options instead of
 * hardcoded ones), and the concierge bot's display name/welcome message.
 * req.workspace is attached by resolvePublicWorkspace middleware.
 */
export async function getPublicConfig(req, res, next) {
  try {
    const [services, chatbotConfig] = await Promise.all([
      Service.find({ workspaceId: req.workspaceId, isActive: true })
        .sort({ category: 1, serviceName: 1 })
        .select('serviceName description category price durationMinutes requiresConsultation')
        .lean(),
      ChatbotConfig.findOne({ workspaceId: req.workspaceId, isActive: true }).lean(),
    ]);

    const workspace = req.workspace;

    return res.status(200).json({
      workspace: {
        name: workspace.name,
        subdomain: workspace.subdomain,
        logoUrl: workspace.clinicSettings?.logoUrl || null,
        brandColor: workspace.clinicSettings?.brandColor || null,
        phone: workspace.clinicSettings?.phone || null,
        address: workspace.clinicSettings?.address || null,
      },
      services,
      chatbot: {
        botName: chatbotConfig?.botName || 'Ava',
        welcomeMessage:
          chatbotConfig?.welcomeMessage ||
          "Hi there! I'm here to help with any questions about our treatments, pricing, or availability. What can I help you with today?",
      },
    });
  } catch (err) {
    return next(err);
  }
}

export default { getPublicConfig };
