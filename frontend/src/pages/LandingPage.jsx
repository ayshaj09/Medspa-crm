import { forwardRef, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Sparkles,
  Syringe,
  Zap,
  Droplets,
  ChevronDown,
  MessageCircle,
  X,
  Send,
  Star,
  MapPin,
  Clock,
  Phone,
  Instagram,
  Facebook,
  CalendarCheck,
} from 'lucide-react';
import { fetchWorkspaceConfig, sendChatMessage } from '../lib/api.js';

// ============================================================================
// This landing page is wired to the SAME workspace/backend as /book/:subdomain
// so the treatments grid and concierge chat always reflect real, bookable
// Service documents - never a marketing list that drifts out of sync with
// what the intake form can actually offer.
// ============================================================================
const WORKSPACE_SUBDOMAIN = 'demo-medspa';
const BOOKING_URL = `/book/${WORKSPACE_SUBDOMAIN}`;

// Shown before the real services have loaded (or if the fetch fails), so the
// page never renders empty. Once `services` loads from the API, it replaces this.
const FALLBACK_TREATMENTS = [
  {
    icon: Syringe,
    title: 'Botox & Fillers',
    description:
      'Soften fine lines and restore volume with precision injectables. Natural-looking results tailored to your face.',
    price: 'From $12/unit',
  },
  {
    icon: Zap,
    title: 'Laser Skin Resurfacing',
    description:
      'Reveal smoother, brighter skin by targeting texture, tone, and sun damage. Minimal downtime, visible glow.',
    price: 'From $350',
  },
  {
    icon: Droplets,
    title: 'HydraFacial',
    description:
      'A deeply hydrating cleanse, exfoliation, and infusion treatment. Instant radiance with zero downtime.',
    price: 'From $199',
  },
  {
    icon: Sparkles,
    title: 'Sculptra',
    description:
      'Gradually rebuild lost collagen for long-lasting, natural volume. Results that improve over months.',
    price: 'From $750',
  },
];

function pickTreatmentIcon(service) {
  const text = `${service.serviceName} ${service.category || ''}`.toLowerCase();
  if (text.includes('laser')) return Zap;
  if (text.includes('facial') || text.includes('hydra')) return Droplets;
  if (text.includes('botox') || text.includes('filler') || text.includes('inject')) return Syringe;
  return Sparkles;
}

function mapServiceToTreatmentCard(service) {
  return {
    icon: pickTreatmentIcon(service),
    title: service.serviceName,
    description: service.description?.trim() || 'Ask Ava below for full details on this treatment.',
    price: `From $${service.price}`,
  };
}

const TESTIMONIALS = [
  {
    name: 'Camille R.',
    quote: 'The most relaxing, luxurious spa experience I have ever had. My skin has never looked better.',
  },
  {
    name: 'Priya M.',
    quote: 'Ava (their concierge) answered all my questions instantly and got me booked in minutes.',
  },
  {
    name: 'Sophia L.',
    quote: 'Subtle, natural results and a team that actually listens. I recommend Glow to everyone I know.',
  },
];

const FALLBACK_PROMPTS = ['How much is Botox?', 'What is HydraFacial?', 'Book an appointment'];

let messageIdCounter = 0;
function nextMessageId() {
  messageIdCounter += 1;
  return messageIdCounter;
}

// ============================================================================
// 🔌 BACKEND INTEGRATION POINT
// ----------------------------------------------------------------------------
// `sendChatMessage` (frontend/src/lib/api.js) posts to this app's real
// Express endpoint: POST /api/public/chat, body { workspaceSubdomain, messages }.
// That endpoint loads the workspace's actual Service documents and system
// prompt, calls OpenAI, and returns { reply, triggerForm }.
//
// Dropping this component into a different app? Point it at your own
// endpoint instead, keeping the same contract - send the full message
// history (`[{ role: 'user' | 'assistant', content: string }]`), get back
// `{ reply, triggerForm }` where `triggerForm` is true once the backend
// detects booking intent:
//
//   const res = await fetch('/api/chat', {
//     method: 'POST',
//     headers: { 'Content-Type': 'application/json' },
//     body: JSON.stringify({ messages: history }),
//   });
//   const { reply, triggerForm } = await res.json();
// ============================================================================

export default function LandingPage() {
  const [services, setServices] = useState([]);
  const [messages, setMessages] = useState([
    {
      id: nextMessageId(),
      role: 'assistant',
      content: "Hi, I'm Ava — Glow's virtual concierge. Ask me about treatments, pricing, or availability!",
      synthetic: true,
    },
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [hasScrolledPastChat, setHasScrolledPastChat] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);
  const [tooltipDismissed, setTooltipDismissed] = useState(false);

  const chatSectionRef = useRef(null);
  const tooltipTimerRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    fetchWorkspaceConfig(WORKSPACE_SUBDOMAIN)
      .then((data) => {
        if (!cancelled) setServices(data.services || []);
      })
      .catch(() => {
        // Keep FALLBACK_TREATMENTS / FALLBACK_PROMPTS on screen; this page
        // should never render empty just because the API is unreachable.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // --------------------------------------------------------------------
  // Scroll-trigger logic: IntersectionObserver tells us both whether the
  // concierge section is currently visible, and - via boundingClientRect -
  // whether it's above the viewport (i.e. the user has scrolled past it,
  // rather than simply not having reached it yet).
  // --------------------------------------------------------------------
  useEffect(() => {
    const target = chatSectionRef.current;
    if (!target) return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setHasScrolledPastChat(!entry.isIntersecting && entry.boundingClientRect.top < 0);
      },
      { threshold: 0.15 }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (hasScrolledPastChat && !tooltipDismissed) {
      setShowTooltip(true);
      tooltipTimerRef.current = setTimeout(() => setShowTooltip(false), 7000);
    } else {
      setShowTooltip(false);
    }
    return () => clearTimeout(tooltipTimerRef.current);
  }, [hasScrolledPastChat, tooltipDismissed]);

  function dismissTooltip() {
    setShowTooltip(false);
    setTooltipDismissed(true);
  }

  function onBookingIntent() {
    // Skip straight to the intake form on the booking page - the visitor
    // already established booking intent in this chat, so making them go
    // through another fresh chat there would repeat what just happened.
    window.location.href = `${BOOKING_URL}?step=intake`;
  }

  async function sendMessage(text) {
    const trimmed = text.trim();
    if (!trimmed || isTyping) return;

    const userMessage = { id: nextMessageId(), role: 'user', content: trimmed };
    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setInput('');
    setIsTyping(true);

    try {
      const history = nextMessages.filter((m) => !m.synthetic).map((m) => ({ role: m.role, content: m.content }));
      const { reply, triggerForm } = await sendChatMessage(WORKSPACE_SUBDOMAIN, history);
      setMessages((prev) => [...prev, { id: nextMessageId(), role: 'assistant', content: reply, triggerForm }]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: nextMessageId(), role: 'assistant', content: "Sorry, I'm having trouble connecting right now." },
      ]);
    } finally {
      setIsTyping(false);
    }
  }

  const treatmentCards = services.length ? services.map(mapServiceToTreatmentCard) : FALLBACK_TREATMENTS;
  const suggestedPrompts = services.length
    ? services.slice(0, 3).map((s) => `How much is ${s.serviceName}?`)
    : FALLBACK_PROMPTS;

  const chatPanelProps = {
    messages,
    input,
    setInput,
    isTyping,
    onSend: sendMessage,
    onBookingIntent,
    suggestedPrompts,
  };

  return (
    <div className="min-h-screen bg-[#fdfaf6] font-sans text-[#2b2620] antialiased">
      <Header />
      <Hero />
      <Treatments treatments={treatmentCards} />

      <ConciergeSection ref={chatSectionRef}>
        <ChatPanel {...chatPanelProps} variant="inline" />
      </ConciergeSection>

      <Testimonials />
      <Footer />

      {/* ---------------------------------------------------------------
          Floating bubble: only rendered once the concierge section has
          scrolled out of view above the viewport, and hidden again while
          the full drawer is open.
      --------------------------------------------------------------- */}
      <AnimatePresence>
        {hasScrolledPastChat && !isDrawerOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.6, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.6, y: 20 }}
            transition={{ type: 'spring', stiffness: 260, damping: 20 }}
            className="fixed bottom-6 left-6 z-50 flex items-end gap-3"
          >
            <AnimatePresence>
              {showTooltip && (
                <motion.div
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  className="relative mb-1 max-w-[220px] rounded-2xl rounded-bl-sm border border-rose-100 bg-white px-4 py-3 text-sm text-[#2b2620] shadow-xl"
                >
                  <button
                    type="button"
                    onClick={dismissTooltip}
                    aria-label="Dismiss tooltip"
                    className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#2b2620] text-white"
                  >
                    <X size={11} />
                  </button>
                  Need help? Click to book an appointment! ✨
                </motion.div>
              )}
            </AnimatePresence>

            <button
              type="button"
              onClick={() => setIsDrawerOpen(true)}
              aria-label="Open chat with Ava"
              className="relative flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-[#f0c9a0] to-[#d4a373] text-white shadow-2xl"
            >
              <span className="absolute inset-0 animate-ping rounded-full bg-[#f0c9a0]/60" />
              <span className="absolute inset-0 rounded-full shadow-[0_0_25px_8px_rgba(240,201,160,0.55)]" />
              <MessageCircle size={26} className="relative" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ---------------------------------------------------------------
          Slide-over drawer: reuses the SAME lifted `messages` state as the
          inline panel, so the conversation continues seamlessly no matter
          which surface the visitor is chatting from.
      --------------------------------------------------------------- */}
      <AnimatePresence>
        {isDrawerOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsDrawerOpen(false)}
              className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 300, damping: 32 }}
              className="fixed bottom-0 left-0 top-0 z-50 flex w-full max-w-sm flex-col bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-rose-100 bg-gradient-to-r from-[#2b2620] to-[#443c33] px-5 py-4 text-white">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#f0c9a0] to-[#d4a373]">
                    <Sparkles size={16} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">Ava · Virtual Concierge</p>
                    <p className="text-[11px] text-white/70">Glow Aesthetics & MedSpa</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsDrawerOpen(false)}
                  aria-label="Close chat"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
                >
                  <X size={16} />
                </button>
              </div>
              <ChatPanel {...chatPanelProps} variant="drawer" />
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-rose-100/60 bg-[#fdfaf6]/90 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <div className="flex items-center gap-2">
          <Sparkles size={20} className="text-[#c99a5b]" />
          <span className="text-lg font-semibold tracking-wide">Glow Aesthetics &amp; MedSpa</span>
        </div>
        <a
          href={BOOKING_URL}
          className="rounded-full bg-[#2b2620] px-5 py-2 text-sm font-medium text-white transition hover:bg-[#443c33]"
        >
          Book Appointment
        </a>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="relative flex min-h-[92vh] items-center overflow-hidden">
      <div className="pointer-events-none absolute -top-32 right-0 h-[32rem] w-[32rem] rounded-full bg-gradient-to-br from-rose-100 via-[#f6e3cf] to-transparent opacity-70 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -left-20 h-[28rem] w-[28rem] rounded-full bg-gradient-to-tr from-[#f0c9a0]/40 to-transparent blur-3xl" />

      <div className="relative mx-auto max-w-4xl px-6 text-center">
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-4 text-xs font-semibold uppercase tracking-[0.3em] text-[#c99a5b]"
        >
          Luxury Medical Aesthetics
        </motion.p>
        <motion.h1
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="text-4xl font-semibold leading-tight tracking-tight text-[#2b2620] sm:text-6xl"
        >
          Reveal Your Natural Radiance
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-slate-500 sm:text-lg"
        >
          Personalized, physician-guided treatments in a serene, boutique setting — because confidence should feel
          effortless.
        </motion.p>
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="mt-9"
        >
          <a
            href={BOOKING_URL}
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#d4a373] to-[#c99a5b] px-8 py-3.5 text-sm font-semibold text-white shadow-lg shadow-[#d4a373]/30 transition hover:opacity-90"
          >
            <CalendarCheck size={16} />
            Book Appointment
          </a>
        </motion.div>
      </div>

      <motion.div
        animate={{ y: [0, 8, 0] }}
        transition={{ repeat: Infinity, duration: 1.8, ease: 'easeInOut' }}
        className="absolute bottom-10 left-1/2 -translate-x-1/2 text-[#c99a5b]"
      >
        <ChevronDown size={26} />
      </motion.div>
    </section>
  );
}

function Treatments({ treatments }) {
  return (
    <section className="mx-auto max-w-6xl px-6 py-24">
      <div className="mx-auto mb-14 max-w-xl text-center">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.3em] text-[#c99a5b]">Our Signature Menu</p>
        <h2 className="text-3xl font-semibold text-[#2b2620] sm:text-4xl">Treatments &amp; Services</h2>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {treatments.map((treatment) => (
          <div
            key={treatment.title}
            className="group flex flex-col rounded-3xl border border-rose-100 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-xl"
          >
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#f6e3cf] to-[#f0c9a0]/60 text-[#a97c3f]">
              <treatment.icon size={22} />
            </div>
            <h3 className="text-lg font-semibold text-[#2b2620]">{treatment.title}</h3>
            <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-500">{treatment.description}</p>
            <div className="mt-5 flex items-center justify-between">
              <span className="text-sm font-semibold text-[#a97c3f]">{treatment.price}</span>
              <a
                href={BOOKING_URL}
                className="text-sm font-medium text-[#2b2620] underline decoration-[#d4a373] decoration-2 underline-offset-4 transition group-hover:text-[#a97c3f]"
              >
                Learn More
              </a>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

const ConciergeSection = forwardRef(function ConciergeSection({ children }, ref) {
  return (
    <section ref={ref} className="bg-gradient-to-b from-[#fdfaf6] to-[#f8ece0] px-6 py-24">
      <div className="mx-auto max-w-2xl text-center">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.3em] text-[#c99a5b]">Ask Us Anything</p>
        <h2 className="text-3xl font-semibold text-[#2b2620] sm:text-4xl">Meet Your Virtual Concierge</h2>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-slate-500">
          Curious about a treatment or ready to book? Chat with Ava below — she's available around the clock.
        </p>
      </div>

      <div className="mx-auto mt-10 max-w-lg overflow-hidden rounded-[28px] border border-rose-100 bg-white shadow-2xl shadow-rose-100/50">
        {children}
      </div>
    </section>
  );
});

function Testimonials() {
  return (
    <section className="mx-auto max-w-5xl px-6 py-24">
      <div className="mx-auto mb-12 max-w-xl text-center">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.3em] text-[#c99a5b]">Client Love</p>
        <h2 className="text-3xl font-semibold text-[#2b2620] sm:text-4xl">What Our Clients Say</h2>
      </div>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
        {TESTIMONIALS.map((t) => (
          <div key={t.name} className="rounded-3xl border border-rose-100 bg-white p-6 shadow-sm">
            <div className="mb-3 flex gap-0.5 text-[#d4a373]">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} size={14} fill="currentColor" strokeWidth={0} />
              ))}
            </div>
            <p className="text-sm leading-relaxed text-slate-600">&ldquo;{t.quote}&rdquo;</p>
            <p className="mt-4 text-sm font-semibold text-[#2b2620]">{t.name}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="bg-[#2b2620] px-6 py-16 text-white">
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 sm:grid-cols-3">
        <div>
          <div className="mb-3 flex items-center gap-2">
            <Sparkles size={18} className="text-[#d4a373]" />
            <span className="font-semibold">Glow Aesthetics &amp; MedSpa</span>
          </div>
          <p className="text-sm leading-relaxed text-white/60">
            Boutique medical aesthetics, personalized to you.
          </p>
          <div className="mt-4 flex gap-3 text-white/60">
            <Instagram size={18} className="transition hover:text-white" />
            <Facebook size={18} className="transition hover:text-white" />
          </div>
        </div>

        <div className="text-sm text-white/70">
          <p className="mb-3 flex items-center gap-2 font-semibold text-white">
            <MapPin size={15} /> Visit Us
          </p>
          <p>123 Main St, Austin, TX 78701</p>
          <p className="mt-3 flex items-center gap-2 font-semibold text-white">
            <Clock size={15} /> Hours
          </p>
          <p>Mon–Fri 9am–5pm · Sat 9am–3pm</p>
        </div>

        <div className="text-sm text-white/70">
          <p className="mb-3 flex items-center gap-2 font-semibold text-white">
            <Phone size={15} /> Contact
          </p>
          <p>(555) 010-0100</p>
          <a href={BOOKING_URL} className="mt-4 inline-block rounded-full bg-white/10 px-5 py-2 font-medium text-white transition hover:bg-white/20">
            Book Appointment
          </a>
        </div>
      </div>
      <p className="mx-auto mt-12 max-w-6xl border-t border-white/10 pt-6 text-xs text-white/40">
        © {new Date().getFullYear()} Glow Aesthetics & MedSpa. All rights reserved.
      </p>
    </footer>
  );
}

function ChatPanel({ messages, input, setInput, isTyping, onSend, onBookingIntent, variant, suggestedPrompts }) {
  const scrollContainerRef = useRef(null);

  // Scroll only the messages container itself (never scrollIntoView, which
  // can drag the whole page's scroll position along with it - especially
  // costly here since the drawer variant mounts mid slide-in animation,
  // while it's still transformed off-screen).
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, isTyping]);

  function handleSubmit(e) {
    e.preventDefault();
    onSend(input);
  }

  const isDrawer = variant === 'drawer';

  return (
    <div className={`flex min-h-0 flex-col ${isDrawer ? 'flex-1' : 'h-[520px]'}`}>
      <div ref={scrollContainerRef} className="scrollbar-thin flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {messages.map((m) => (
          <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed shadow-sm ${
                m.role === 'user'
                  ? 'rounded-br-sm bg-[#2b2620] text-white'
                  : 'rounded-bl-sm border border-rose-100 bg-[#fdfaf6] text-[#2b2620]'
              }`}
            >
              {m.content}
              {m.triggerForm && (
                <button
                  type="button"
                  onClick={onBookingIntent}
                  className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#d4a373] to-[#c99a5b] px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:opacity-90"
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
            <div className="flex items-center gap-1 rounded-2xl rounded-bl-sm border border-rose-100 bg-[#fdfaf6] px-4 py-3">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#c99a5b] [animation-delay:-0.2s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#c99a5b] [animation-delay:-0.1s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#c99a5b]" />
            </div>
          </div>
        )}
      </div>

      {messages.length === 1 && (
        <div className="flex flex-wrap gap-1.5 px-4 pb-2">
          {suggestedPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => onSend(prompt)}
              className="rounded-full border border-rose-200 bg-white px-3 py-1.5 text-[11.5px] font-medium text-[#a97c3f] transition hover:bg-[#f6e3cf]"
            >
              {prompt}
            </button>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} className="shrink-0 border-t border-rose-100 bg-white px-3 py-3">
        <div className="flex items-center gap-2 rounded-full border border-rose-200 bg-[#fdfaf6] px-2 py-1.5 focus-within:border-[#d4a373] focus-within:ring-2 focus-within:ring-[#f0c9a0]/40">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about treatments, pricing..."
            className="min-w-0 flex-1 bg-transparent px-2 text-[13.5px] text-[#2b2620] placeholder:text-slate-400 focus:outline-none"
            maxLength={2000}
          />
          <button
            type="submit"
            disabled={!input.trim() || isTyping}
            aria-label="Send message"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#2b2620] text-white transition disabled:cursor-not-allowed disabled:opacity-30"
          >
            <Send size={14} />
          </button>
        </div>
      </form>
    </div>
  );
}
