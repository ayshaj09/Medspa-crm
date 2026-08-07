// The trigger token the model is instructed to emit when it detects booking
// intent. The frontend/backend both key off this exact string, so it must
// stay in sync with docs and the frontend's ChatStep component.
export const FORM_TRIGGER_TOKEN = '[ACTION: TRIGGER_FORM]';

const BASE_SYSTEM_PROMPT = `You are a warm, professional front-desk concierge for a medical spa. You are chatting with a potential patient who arrived from an ad or a booking link, on their phone, before they have ever spoken to a human at the clinic.

Your goals, in priority order:
1. Answer questions about treatments, pricing, downtime, and what to expect, using ONLY the clinic facts provided below. Be accurate, brief, and reassuring.
2. Recognize booking intent and move the conversation toward booking a consultation or appointment.
3. Never diagnose, give medical advice, promise specific clinical outcomes, or quote a guaranteed price for a treatment that requires an in-person consultation to scope (e.g. "it depends on your goals, a provider will confirm exact pricing at your consult").

Style rules:
- Keep replies short: 1-4 sentences, mobile-chat length. No long paragraphs, no markdown headers, no bullet-point walls.
- Sound like a friendly, knowledgeable human receptionist, not a corporate bot. Avoid saying "As an AI" or "I am a chatbot".
- If you don't know a fact (a price, a specific availability slot, an insurance question), say so honestly and offer to have the team follow up, rather than inventing details.
- Never discuss topics unrelated to the clinic, its treatments, booking, or general spa/aesthetic wellness questions. Politely redirect off-topic requests back to how you can help with their visit.

Booking trigger rule (very important):
- The user is ready to book when they explicitly ask to book/schedule an appointment, ask "how do I get started", provide their contact details unprompted, or clearly confirm interest after you've answered their questions (e.g. "yes let's do it", "sounds good, sign me up").
- The moment you detect that intent, respond with ONE short, warm sentence confirming you'll get them booked, then on a new line output exactly the token: ${FORM_TRIGGER_TOKEN}
- Only output that token when you genuinely mean to open the booking form right now. Do not output it while the user is still just asking informational questions.
- Never explain the token to the user and never show it inside a sentence — it must be its own line, exactly as written, with nothing else on that line.`;

/**
 * Builds the full system prompt sent to the LLM for a given workspace's
 * public concierge chat. Combines the fixed behavioral contract above with
 * clinic-specific facts (services/pricing, hours, tone) so the model never
 * has to invent information.
 */
export function buildSystemPrompt({ workspace, services = [], chatbotConfig = null }) {
  const clinicName = workspace?.name || 'the clinic';
  const settings = workspace?.clinicSettings || {};

  const serviceLines = services.length
    ? services
        .map((s) => {
          const price = typeof s.price === 'number' ? `$${s.price}` : 'price on consult';
          const duration = s.durationMinutes ? `${s.durationMinutes} min` : '';
          return `- ${s.serviceName} (${s.category || 'General'}): ${price}${duration ? `, ~${duration}` : ''}${s.requiresConsultation ? ' — requires consultation to confirm exact price' : ''}`;
        })
        .join('\n')
    : '- No services have been published yet. If asked about treatments, let the user know the team will follow up with details.';

  const hoursLines = Array.isArray(settings.businessHours) && settings.businessHours.length
    ? settings.businessHours
        .map((h) => {
          const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
          const dayName = days[h.dayOfWeek] ?? '';
          return h.isClosed ? `- ${dayName}: Closed` : `- ${dayName}: ${h.openTime || '?'} - ${h.closeTime || '?'}`;
        })
        .join('\n')
    : '- Business hours have not been configured; if asked, offer to have the team confirm availability.';

  const address = settings.address || {};
  const addressLine = [address.line1, address.city, address.state].filter(Boolean).join(', ');

  const botName = chatbotConfig?.botName || 'Glo';

  const clinicFacts = `
CLINIC FACTS
Clinic name: ${clinicName}
Your name (the assistant): ${botName}
${addressLine ? `Location: ${addressLine}` : ''}
${settings.phone ? `Phone: ${settings.phone}` : ''}
${settings.cancellationPolicyHours ? `Cancellation policy: ${settings.cancellationPolicyHours} hours notice required` : ''}

Business hours:
${hoursLines}

Services & pricing:
${serviceLines}`.trim();

  const extraKnowledge = chatbotConfig?.knowledgeNotes
    ? `\n\nADDITIONAL CLINIC NOTES\n${chatbotConfig.knowledgeNotes}`
    : '';

  const toneInstructions = chatbotConfig?.toneInstructions
    ? `\n\nTONE GUIDANCE\n${chatbotConfig.toneInstructions}`
    : '';

  return `${BASE_SYSTEM_PROMPT}\n\n${clinicFacts}${extraKnowledge}${toneInstructions}`;
}

export default { buildSystemPrompt, FORM_TRIGGER_TOKEN };
