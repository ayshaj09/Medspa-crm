import { Service, ChatbotConfig } from '../models/index.js';
import { getConciergeReply } from '../services/aiConciergeService.js';

const MAX_MESSAGES = 40;
const MAX_MESSAGE_LENGTH = 2000;

function validateMessages(messages) {
  if (!Array.isArray(messages) || messages.length === 0) {
    return 'messages must be a non-empty array';
  }
  if (messages.length > MAX_MESSAGES) {
    return `messages cannot exceed ${MAX_MESSAGES} entries`;
  }
  for (const message of messages) {
    if (!message || typeof message !== 'object') {
      return 'each message must be an object';
    }
    if (message.role !== 'user' && message.role !== 'assistant') {
      return 'each message.role must be "user" or "assistant"';
    }
    if (typeof message.content !== 'string' || !message.content.trim()) {
      return 'each message.content must be a non-empty string';
    }
    if (message.content.length > MAX_MESSAGE_LENGTH) {
      return `message.content cannot exceed ${MAX_MESSAGE_LENGTH} characters`;
    }
  }
  return null;
}

/**
 * POST /api/public/chat
 * Body: { workspaceSubdomain, messages: [{ role, content }] }
 * req.workspace is attached by resolvePublicWorkspace middleware.
 */
export async function handleChat(req, res, next) {
  try {
    const { messages } = req.body;

    const validationError = validateMessages(messages);
    if (validationError) {
      return res.status(400).json({ error: validationError });
    }

    const sanitizedMessages = messages.map((m) => ({
      role: m.role,
      content: m.content.trim(),
    }));

    const [services, chatbotConfig] = await Promise.all([
      Service.find({ workspaceId: req.workspaceId, isActive: true }).sort({ category: 1 }).lean(),
      ChatbotConfig.findOne({ workspaceId: req.workspaceId, isActive: true }).lean(),
    ]);

    const { reply, triggerForm } = await getConciergeReply({
      workspace: req.workspace,
      services,
      chatbotConfig,
      messages: sanitizedMessages,
    });

    return res.status(200).json({ reply, triggerForm });
  } catch (err) {
    if (err?.status === 401 || err?.status === 403) {
      console.error('[public/chat] AI provider auth error:', err.message);
      return res.status(502).json({ error: 'The concierge is temporarily unavailable. Please try again shortly.' });
    }
    return next(err);
  }
}

export default { handleChat };
