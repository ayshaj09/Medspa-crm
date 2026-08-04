import { useEffect, useRef, useState } from 'react';
import { Send, CalendarCheck } from 'lucide-react';
import { sendChatMessage } from '../../lib/api.js';

let messageIdCounter = 0;
function nextId() {
  messageIdCounter += 1;
  return messageIdCounter;
}

function buildSuggestedPrompts(services) {
  if (services?.length) {
    return services.slice(0, 3).map((s) => `How much is ${s.serviceName}?`);
  }
  return ['What treatments do you offer?', 'How much is lip filler?', 'Book an appointment'];
}

export default function ChatStep({ workspaceSubdomain, chatbotConfig, services, onBookingIntent, onManualBook }) {
  const [messages, setMessages] = useState(() => [
    { id: nextId(), role: 'assistant', content: chatbotConfig?.welcomeMessage, synthetic: true },
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isTyping]);

  async function sendMessage(text) {
    const trimmed = text.trim();
    if (!trimmed || isTyping) return;

    const userMessage = { id: nextId(), role: 'user', content: trimmed };
    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setInput('');
    setError('');
    setIsTyping(true);

    try {
      const history = nextMessages
        .filter((m) => !m.synthetic)
        .map((m) => ({ role: m.role, content: m.content }));

      const { reply, triggerForm } = await sendChatMessage(workspaceSubdomain, history);

      setMessages((prev) => [...prev, { id: nextId(), role: 'assistant', content: reply, triggerForm }]);

      if (triggerForm) {
        onBookingIntent();
      }
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setIsTyping(false);
      inputRef.current?.focus();
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    sendMessage(input);
  }

  const suggestions = buildSuggestedPrompts(services);
  const showSuggestions = messages.length === 1;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="scrollbar-thin flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {messages.map((m) => (
          <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[82%] animate-fade-in rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed shadow-sm ${
                m.role === 'user'
                  ? 'rounded-br-sm bg-slate-900 text-white'
                  : 'rounded-bl-sm border border-slate-100 bg-white text-slate-700'
              }`}
            >
              {m.content}
              {m.triggerForm && (
                <button
                  type="button"
                  onClick={onBookingIntent}
                  className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-rose-500 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:opacity-90"
                >
                  <CalendarCheck size={14} />
                  Continue to booking
                </button>
              )}
            </div>
          </div>
        ))}

        {isTyping && (
          <div className="flex justify-start">
            <div className="flex items-center gap-1 rounded-2xl rounded-bl-sm border border-slate-100 bg-white px-4 py-3 shadow-sm">
              <span className="h-1.5 w-1.5 animate-bounce-dot rounded-full bg-slate-400 [animation-delay:-0.2s]" />
              <span className="h-1.5 w-1.5 animate-bounce-dot rounded-full bg-slate-400 [animation-delay:-0.1s]" />
              <span className="h-1.5 w-1.5 animate-bounce-dot rounded-full bg-slate-400" />
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-rose-100 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-600">
            {error} You can also{' '}
            <button type="button" onClick={onManualBook} className="font-semibold underline underline-offset-2">
              book directly
            </button>
            .
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {showSuggestions && (
        <div className="flex flex-wrap gap-1.5 px-4 pb-2">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => sendMessage(s)}
              className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11.5px] font-medium text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} className="shrink-0 border-t border-slate-100 bg-white px-3 py-3">
        <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-2 py-1.5 focus-within:border-indigo-300 focus-within:ring-2 focus-within:ring-indigo-100">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about treatments, pricing..."
            className="min-w-0 flex-1 bg-transparent px-2 text-[13.5px] text-slate-800 placeholder:text-slate-400 focus:outline-none"
            maxLength={2000}
          />
          <button
            type="submit"
            disabled={!input.trim() || isTyping}
            aria-label="Send message"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-white transition disabled:cursor-not-allowed disabled:opacity-30"
          >
            <Send size={14} />
          </button>
        </div>
      </form>
    </div>
  );
}
