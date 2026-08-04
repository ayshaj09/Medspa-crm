import OpenAI from 'openai';
import { buildSystemPrompt, FORM_TRIGGER_TOKEN } from './systemPrompt.js';

const MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';
const MAX_HISTORY_MESSAGES = 20;

let client = null;

function getClient() {
  if (!process.env.OPENAI_API_KEY) {
    return null;
  }
  if (!client) {
    client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return client;
}

/**
 * Strips the trigger token from a model reply and reports whether it was
 * present. The token must appear on its own line per the system prompt
 * contract; we still trim defensively in case the model wraps it in
 * whitespace or trailing punctuation.
 */
function extractTrigger(rawText) {
  const triggerForm = rawText.includes(FORM_TRIGGER_TOKEN);
  const reply = rawText
    .split(FORM_TRIGGER_TOKEN)
    .join('')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return { reply, triggerForm };
}

/**
 * Deterministic, keyword-based fallback used when no OPENAI_API_KEY is
 * configured (local dev without a key, or a temporary outage). Keeps the
 * public widget functional end-to-end instead of hard-failing the request.
 */
function fallbackReply({ messages, chatbotConfig }) {
  const lastUserMessage = [...messages].reverse().find((m) => m.role === 'user');
  const text = (lastUserMessage?.content || '').toLowerCase();
  const keywords = chatbotConfig?.triggerKeywords?.length
    ? chatbotConfig.triggerKeywords
    : ['book', 'appointment', 'schedule', 'sign me up', 'get started'];

  const hasBookingIntent = keywords.some((kw) => text.includes(kw.toLowerCase()));

  if (hasBookingIntent) {
    return {
      reply: "I'd love to get you booked in — let's grab a few quick details.",
      triggerForm: true,
    };
  }

  return {
    reply:
      "Thanks for reaching out! Our team can walk you through pricing and treatment details in detail once we hear a bit more about what you're looking for. Would you like to go ahead and book a consultation?",
    triggerForm: false,
  };
}

/**
 * Generates the concierge bot's next reply for a public chat session.
 *
 * @param {object} params
 * @param {object} params.workspace - loaded Workspace document
 * @param {object[]} params.services - active Service documents for the workspace
 * @param {object|null} params.chatbotConfig - loaded ChatbotConfig document, if any
 * @param {{role: 'user'|'assistant', content: string}[]} params.messages - full chat history, oldest first
 * @returns {Promise<{reply: string, triggerForm: boolean}>}
 */
export async function getConciergeReply({ workspace, services, chatbotConfig, messages }) {
  const trimmedHistory = messages.slice(-MAX_HISTORY_MESSAGES);
  const openai = getClient();

  if (!openai) {
    return fallbackReply({ messages: trimmedHistory, chatbotConfig });
  }

  const systemPrompt = buildSystemPrompt({ workspace, services, chatbotConfig });

  const response = await openai.chat.completions.create({
    model: MODEL,
    max_tokens: 400,
    messages: [
      { role: 'system', content: systemPrompt },
      ...trimmedHistory.map((m) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.content,
      })),
    ],
  });

  const rawText = (response.choices?.[0]?.message?.content || '').trim();

  return extractTrigger(rawText);
}

export default { getConciergeReply };
