import { forwardRef, useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useMotionValueEvent,
  useScroll,
  useTransform,
} from 'framer-motion';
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
import StepperHeader from '../components/booking/StepperHeader.jsx';
import IntakeFormStep from '../components/booking/IntakeFormStep.jsx';
import ConfirmationStep from '../components/booking/ConfirmationStep.jsx';

// ============================================================================
// This landing page is wired to the SAME workspace/backend as /book/:subdomain
// so the treatments grid and concierge chat always reflect real, bookable
// Service documents - never a marketing list that drifts out of sync with
// what the intake form can actually offer. The standalone /book/:subdomain
// route (BookingPage.jsx) still exists as a direct, shareable deep link (e.g.
// for SMS/ad campaigns); this page's own CTAs instead drive the SAME
// chat -> intake -> confirmation stepper in place, so a visitor never leaves
// the page or loses progress while browsing.
// ============================================================================
const WORKSPACE_SUBDOMAIN = 'demo-medspa';
const BOOKING_URL = `/book/${WORKSPACE_SUBDOMAIN}`;

// Verified, license-friendly Unsplash photography (checked individually
// before use). Keyed loosely by vibe so treatment cards and decorative
// collage spots can each pick something relevant.
const IMG = {
  hotStones: 'https://images.unsplash.com/photo-1600334129128-685c5582fd35?w=1600&q=80',
  facialMask: 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?w=1200&q=80',
  injectable: 'https://images.unsplash.com/photo-1512290923902-8a9f81dc236c?w=1200&q=80',
  dermaplaning: 'https://images.unsplash.com/photo-1552693673-1bf958298935?w=1400&q=80',
  oilPour: 'https://images.unsplash.com/photo-1544161515-4ab6ce6db874?w=1200&q=80',
  maskBowl: 'https://images.unsplash.com/photo-1616394584738-fc6e612e71b9?w=1200&q=80',
};

// Shown before the real services have loaded (or if the fetch fails), so the
// page never renders empty. Once `services` loads from the API, it replaces this.
const FALLBACK_TREATMENTS = [
  {
    icon: Syringe,
    image: IMG.injectable,
    title: 'Botox & Fillers',
    description:
      'Soften fine lines and restore volume with precision injectables. Natural-looking results tailored to your face.',
    price: 'From $12/unit',
  },
  {
    icon: Zap,
    image: IMG.dermaplaning,
    title: 'Laser Skin Resurfacing',
    description:
      'Reveal smoother, brighter skin by targeting texture, tone, and sun damage. Minimal downtime, visible glow.',
    price: 'From $350',
  },
  {
    icon: Droplets,
    image: IMG.facialMask,
    title: 'HydraFacial',
    description:
      'A deeply hydrating cleanse, exfoliation, and infusion treatment. Instant radiance with zero downtime.',
    price: 'From $199',
  },
];

function pickTreatmentIcon(service) {
  const text = `${service.serviceName} ${service.category || ''}`.toLowerCase();
  if (text.includes('laser')) return Zap;
  if (text.includes('facial') || text.includes('hydra')) return Droplets;
  if (text.includes('botox') || text.includes('filler') || text.includes('inject')) return Syringe;
  return Sparkles;
}

function pickTreatmentImage(service) {
  const text = `${service.serviceName} ${service.category || ''}`.toLowerCase();
  if (text.includes('laser')) return IMG.dermaplaning;
  if (text.includes('hydra') || text.includes('facial')) return IMG.facialMask;
  if (text.includes('botox') || text.includes('filler') || text.includes('inject')) return IMG.injectable;
  return IMG.maskBowl;
}

function mapServiceToTreatmentCard(service) {
  return {
    icon: pickTreatmentIcon(service),
    image: pickTreatmentImage(service),
    title: service.serviceName,
    description: service.description?.trim() || 'Ask Ava below for full details on this treatment.',
    price: `From $${service.price}`,
  };
}

// Illustrative practice metrics - swap for your real numbers.
const PROOF_STATS = [
  { value: '500+', label: 'Treatments delivered' },
  { value: '4.9★', label: 'Average client rating' },
  { value: '10+ yrs', label: 'Combined provider experience' },
];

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

const FALLBACK_PROMPTS = ['How much is Botox?', 'What is HydraFacial?', 'Book a consultation'];

let messageIdCounter = 0;
function nextMessageId() {
  messageIdCounter += 1;
  return messageIdCounter;
}

// ============================================================================
// 🔌 BACKEND INTEGRATION POINT
// ----------------------------------------------------------------------------
// Everything the concierge stepper needs to talk to your backend lives in
// this one block: `sendChatMessage` (chat turns), `IntakeFormStep`'s own
// submit handler (POST /api/public/intake), and `fetchWorkspaceConfig`
// (workspace/services/chatbot bootstrap). Swap in your own `useChat()` hook
// or fetchers here without touching any of the layout/animation code below -
// `sendMessage()` is the single call site for the chat turn, and the
// `step`/`messages`/`confirmedPatient` state below is the only state the
// rest of the page depends on.
//
// Current wiring: `sendChatMessage` posts to this app's real Express
// endpoint, POST /api/public/chat, body { workspaceSubdomain, messages }.
// It returns { reply, triggerForm } - `triggerForm: true` means the backend's
// system prompt detected booking intent, which is what advances `step` to
// 'intake' below.
// ============================================================================

export default function LandingPage() {
  const [config, setConfig] = useState(null);
  const [step, setStep] = useState('chat'); // 'chat' | 'intake' | 'confirmation'
  const [confirmedPatient, setConfirmedPatient] = useState(null);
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
        if (cancelled) return;
        setConfig(data);
        // Swap in the real welcome copy once it loads, but only if the
        // visitor hasn't started chatting yet (don't rewrite history).
        setMessages((prev) =>
          prev.length === 1 && prev[0].synthetic && data.chatbot?.welcomeMessage
            ? [{ ...prev[0], content: data.chatbot.welcomeMessage }]
            : prev
        );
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

  // Any "Book" CTA across the page - hero, header, footer, treatment cards,
  // and the chat's own trigger - all funnel through this one handler, so
  // booking intent always means the same thing: advance the SAME stepper
  // in place. Nothing ever navigates away or restarts the conversation.
  function goToBooking() {
    setStep('intake');
    if (!isDrawerOpen) {
      chatSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function handleIntakeSuccess(result) {
    setConfirmedPatient(result.patient);
    setStep('confirmation');
  }

  function handleStartOver() {
    setConfirmedPatient(null);
    setStep('chat');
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
      if (triggerForm) setStep('intake');
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: nextMessageId(), role: 'assistant', content: "Sorry, I'm having trouble connecting right now." },
      ]);
    } finally {
      setIsTyping(false);
    }
  }

  const services = config?.services || [];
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
    onBookingIntent: goToBooking,
    suggestedPrompts,
  };

  // Renders whichever step is active - shared verbatim between the inline
  // spotlight section and the floating drawer (see isDrawerOpen usage below)
  // so there is only ever ONE mounted instance of the intake form / chat at
  // a time. That's what makes state genuinely persist across the two
  // surfaces, rather than each holding its own independent copy.
  //
  // This MUST be a plain JSX value, not a nested component function - a
  // function defined inside LandingPage's body is a brand-new component
  // type on every render, so React would unmount and remount the whole
  // subtree (including ChatPanel's <input>) on every keystroke, dropping
  // focus after a single character.
  const conciergeStepper = (
    <>
      <StepperHeader
        workspace={config?.workspace}
        step={step}
        onBack={() => setStep('chat')}
        onBook={() => setStep('intake')}
      />
      {step === 'chat' && <ChatPanel {...chatPanelProps} />}
      {step === 'intake' && (
        <IntakeFormStep workspaceSubdomain={WORKSPACE_SUBDOMAIN} services={services} onSuccess={handleIntakeSuccess} />
      )}
      {step === 'confirmation' && <ConfirmationStep patient={confirmedPatient} onStartOver={handleStartOver} />}
    </>
  );

  return (
    <div className="min-h-screen bg-[#fdfaf6] font-sans text-[#2b2620] antialiased">
      <ScrollProgressBar />
      <Header onBook={goToBooking} />
      <Hero onBook={goToBooking} />
      <Treatments treatments={treatmentCards} onBook={goToBooking} />

      <ConciergeSection ref={chatSectionRef}>
        {!isDrawerOpen && conciergeStepper}
        {isDrawerOpen && (
          <div className="flex h-[520px] flex-col items-center justify-center gap-3 px-8 text-center">
            <MessageCircle size={28} className="text-[#c99a5b]" />
            <p className="text-sm text-slate-400">Continuing in the chat bubble, bottom-left ↓</p>
          </div>
        )}
      </ConciergeSection>

      <Philosophy />
      <Testimonials />
      <Footer onBook={goToBooking} />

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
                  Need assistance? Tap to chat ✨
                </motion.div>
              )}
            </AnimatePresence>

            <button
              type="button"
              onClick={() => setIsDrawerOpen(true)}
              aria-label="Open concierge chat"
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
          Slide-over drawer: renders the SAME ConciergeStepper, driven by
          the SAME lifted step/messages/confirmedPatient state as the inline
          section, so the visitor's conversation and progress carry over
          exactly no matter which surface they're on.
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
              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                aria-label="Close chat"
                className="absolute right-4 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
              >
                <X size={16} />
              </button>
              {conciergeStepper}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

// A thin gradient bar pinned to the very top of the viewport whose width
// tracks overall page scroll progress - a nod to the inspiration site's
// scroll-progress dashes, implemented independently of the concierge
// section's own IntersectionObserver so the two never interfere.
function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useTransform(scrollYProgress, [0, 1], [0, 1]);
  return (
    <motion.div
      style={{ scaleX }}
      className="fixed left-0 top-0 z-50 h-[3px] w-full origin-left bg-gradient-to-r from-[#f0c9a0] via-[#d4a373] to-[#c99a5b]"
    />
  );
}

function Header({ onBook }) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 64);
    }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-colors duration-300 ${
        scrolled ? 'border-b border-rose-100/60 bg-[#fdfaf6]/95 backdrop-blur-sm' : 'bg-transparent'
      }`}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <div className={`flex items-center gap-2 transition-colors ${scrolled ? 'text-[#2b2620]' : 'text-white'}`}>
          <Sparkles size={18} className="text-[#d4a373]" />
          <span className="font-display text-lg tracking-tight">GLOW</span>
        </div>

        <nav
          className={`hidden items-center gap-8 text-xs font-semibold uppercase tracking-[0.2em] transition-colors md:flex ${
            scrolled ? 'text-[#2b2620]/70' : 'text-white/80'
          }`}
        >
          <a href="#treatments" className="transition hover:text-[#c99a5b]">
            Treatments
          </a>
          <a href="#philosophy" className="transition hover:text-[#c99a5b]">
            About
          </a>
          <a href="#reviews" className="transition hover:text-[#c99a5b]">
            Reviews
          </a>
        </nav>

        <button
          type="button"
          onClick={onBook}
          className={`rounded-full px-5 py-2 text-xs font-semibold uppercase tracking-[0.1em] transition ${
            scrolled ? 'bg-[#2b2620] text-white hover:bg-[#443c33]' : 'bg-white text-[#2b2620] hover:bg-white/90'
          }`}
        >
          Book Now
        </button>
      </div>
    </header>
  );
}

function Hero({ onBook }) {
  const heroRef = useRef(null);
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ['start start', 'end start'] });
  const imageScale = useTransform(scrollYProgress, [0, 1], [1, 1.18]);
  const imageY = useTransform(scrollYProgress, [0, 1], [0, 80]);

  return (
    <section ref={heroRef} className="relative flex h-screen min-h-[640px] w-full items-end overflow-hidden">
      <motion.img
        style={{ scale: imageScale, y: imageY }}
        src={IMG.hotStones}
        alt="Hot stone spa treatment with orchids"
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#2b2620]/85 via-[#2b2620]/25 to-[#2b2620]/50" />

      <div className="relative z-10 w-full px-6 pb-16 pt-32 sm:px-10 sm:pb-20">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6 flex flex-wrap items-center gap-3 text-sm text-[#f0dcc0]"
        >
          <span>Your glow begins here. Welcome to Glow.</span>
          <button type="button" onClick={onBook} className="underline decoration-[#d4a373] underline-offset-4 transition hover:text-white">
            Book an Appointment
          </button>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="font-display text-[3.5rem] uppercase leading-[0.86] tracking-tight text-white sm:text-[8rem]"
        >
          Glow
          <br />
          Medspa
        </motion.h1>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="mt-8 flex items-center gap-4"
        >
          <button
            type="button"
            onClick={onBook}
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#d4a373] px-8 py-3.5 text-sm font-semibold text-white shadow-lg shadow-black/30 transition hover:opacity-90"
          >
            <CalendarCheck size={16} />
            Book Consultation
          </button>
        </motion.div>
      </div>

      <motion.div
        animate={{ y: [0, 8, 0] }}
        transition={{ repeat: Infinity, duration: 1.8, ease: 'easeInOut' }}
        className="absolute right-8 top-28 z-10 text-white/70"
      >
        <ChevronDown size={26} />
      </motion.div>
    </section>
  );
}

// Fun, energetic ticker of treatment keywords - an infinite CSS-driven
// marquee (duplicated content + keyframe translate) rather than
// scroll-jacking, so it never competes with the page's real scroll state.
function Treatments({ treatments, onBook }) {
  return (
    <section id="treatments" className="mx-auto max-w-6xl px-6 py-24">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.5 }}
        className="mx-auto mb-14 max-w-xl text-center"
      >
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.3em] text-[#c99a5b]">
          Scientific Rituals
        </p>
        <h2 className="font-display text-3xl uppercase tracking-tight text-[#2b2620] sm:text-4xl">
          Treatments &amp; Rituals
        </h2>
      </motion.div>

      <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {treatments.map((treatment, i) => (
          <motion.div
            key={treatment.title}
            initial={{ opacity: 0, y: 32 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ delay: i * 0.1 }}
            className="group relative flex flex-col overflow-hidden rounded-3xl border border-rose-100 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl"
          >
            <div className="relative h-52 w-full overflow-hidden">
              <img
                src={treatment.image}
                alt={treatment.title}
                className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
              <div className="absolute bottom-3 left-3 flex h-9 w-9 items-center justify-center rounded-xl bg-white/90 text-[#a97c3f] backdrop-blur">
                <treatment.icon size={18} />
              </div>
            </div>
            <div className="flex flex-1 flex-col p-7">
              <h3 className="font-display text-lg uppercase tracking-tight text-[#2b2620]">{treatment.title}</h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-500">{treatment.description}</p>
              <div className="mt-5 flex items-center justify-between">
                <span className="text-sm font-semibold text-[#a97c3f]">{treatment.price}</span>
                <button
                  type="button"
                  onClick={onBook}
                  className="text-sm font-medium text-[#2b2620] underline decoration-[#d4a373] decoration-2 underline-offset-4 transition group-hover:text-[#a97c3f]"
                >
                  Book This Ritual
                </button>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

const ConciergeSection = forwardRef(function ConciergeSection({ children }, ref) {
  return (
    <section ref={ref} className="bg-gradient-to-b from-[#fdfaf6] to-[#f8ece0] px-6 py-24">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.5 }}
        className="mx-auto max-w-2xl text-center"
      >
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.3em] text-[#c99a5b]">Ask Us Anything</p>
        <h2 className="font-display text-3xl uppercase tracking-tight text-[#2b2620] sm:text-4xl">
          Meet Your Virtual Concierge
        </h2>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-slate-500">
          Curious about a treatment or ready to book? Chat with Ava below — she's available around the clock, and
          your conversation carries with you anywhere on the page.
        </p>
      </motion.div>

      <div className="mx-auto mt-10 flex max-w-3xl items-center justify-center gap-8">
        <motion.img
          initial={{ opacity: 0, x: -20, rotate: -4 }}
          whileInView={{ opacity: 1, x: 0, rotate: -4 }}
          viewport={{ once: true, amount: 0.4 }}
          src={IMG.oilPour}
          alt=""
          className="hidden h-[420px] w-40 shrink-0 rounded-[28px] border-4 border-white object-cover shadow-xl lg:block"
        />

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          className="flex h-[640px] max-h-[80vh] w-full max-w-lg flex-col overflow-hidden rounded-[28px] border border-rose-100 bg-white shadow-2xl shadow-rose-100/50"
        >
          {children}
        </motion.div>
      </div>
    </section>
  );
});

// Split-screen "Philosophy & Scientific Proof" - a sticky left image stays
// pinned via plain CSS `position: sticky` (robust, no scroll-jacking JS)
// while editorial copy and stat callouts scroll past on the right.
function Philosophy() {
  return (
    <section id="philosophy" className="mx-auto max-w-6xl px-6 py-24">
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-2">
        <div className="lg:sticky lg:top-24 lg:h-[560px]">
          <motion.img
            initial={{ opacity: 0, scale: 0.96 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true, amount: 0.4 }}
            src={IMG.dermaplaning}
            alt="Clinical treatment in progress"
            className="h-full w-full rounded-[32px] object-cover shadow-2xl"
          />
        </div>

        <div className="flex flex-col justify-center gap-12 py-4">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.5 }}
          >
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.3em] text-[#c99a5b]">Our Philosophy</p>
            <h2 className="font-display text-3xl uppercase tracking-tight text-[#2b2620] sm:text-4xl">
              Science-Led, Results You Can Feel
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-500 sm:text-base">
              Every protocol at Glow is designed by physicians and refined by outcomes, not trends. We start with a
              real consultation, build a plan around your goals, and measure success the way you do — in how you
              feel when you look in the mirror.
            </p>
          </motion.div>

          <div className="grid grid-cols-3 gap-4">
            {PROOF_STATS.map((stat, i) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.5 }}
                transition={{ delay: i * 0.1 }}
                className="rounded-2xl border border-rose-100 bg-white p-5 text-center shadow-sm"
              >
                <p className="font-display text-2xl text-[#a97c3f] sm:text-3xl">{stat.value}</p>
                <p className="mt-1 text-xs leading-snug text-slate-500">{stat.label}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

// The headline reads as one plain sentence until it scrolls into view, at
// which point three accent phrases mount *inside* the sentence, slowly and
// one after another. Every word is its own `layout`-animated span sharing a
// LayoutGroup, so when an accent phrase appears the surrounding words
// genuinely reflow to make room for it - the words visually "split apart"
// rather than anything just fading in on top of fixed text. Mirrors the
// reference site's "REAL {4.9★} RESULTS..." treatment, restyled in the
// site's own cream/gold palette instead of black-and-white, and left as
// plain colored text rather than boxed pills per feedback.
function RevealWord({ children }) {
  return (
    <motion.span layout="position" className="inline-block text-3xl sm:text-4xl md:text-5xl">
      {children}
    </motion.span>
  );
}

function RevealAccent({ icon, children }) {
  return (
    <motion.span
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 14 }}
      transition={{ duration: 0.6, ease: 'easeOut' }}
      className="inline-flex items-center gap-1.5 align-middle text-base text-[#2b2620]"
    >
      {icon}
      {children}
    </motion.span>
  );
}

// Each accent phrase is tied to its own slice of this section's scroll
// progress (rather than a single "in view" trigger firing all three on a
// timer), so the words genuinely split apart one at a time as you scroll -
// and reverse again if you scroll back up.
function RealResultsHeading() {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.9', 'end 0.35'] });

  const [showRating, setShowRating] = useState(false);
  const [showTreatments, setShowTreatments] = useState(false);
  const [showGlow, setShowGlow] = useState(false);

  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    setShowRating(v > 0.2);
    setShowTreatments(v > 0.5);
    setShowGlow(v > 0.8);
  });

  return (
    <div ref={ref}>
      <LayoutGroup>
        <motion.h2
          layout
          transition={{ layout: { duration: 0.5, ease: 'easeInOut' } }}
          className="mx-auto flex max-w-3xl flex-wrap items-center justify-center gap-x-2.5 gap-y-3 px-6 text-center font-display uppercase leading-[1.15] tracking-tight text-[#2b2620]"
        >
          <RevealWord>Real</RevealWord>
          <AnimatePresence>
            {showRating && (
              <RevealAccent key="rating">
                4.9 <Star size={14} className="inline" fill="currentColor" strokeWidth={0} /> Rating
              </RevealAccent>
            )}
          </AnimatePresence>
          <RevealWord>Results,</RevealWord>
          <RevealWord>No</RevealWord>
          <RevealWord>Filters,</RevealWord>
          <AnimatePresence>
            {showTreatments && (
              <RevealAccent key="reviews">500+ Treatments</RevealAccent>
            )}
          </AnimatePresence>
          <RevealWord>No</RevealWord>
          <RevealWord>Retouching,</RevealWord>
          <RevealWord>Just</RevealWord>
          <AnimatePresence>
            {showGlow && (
              <RevealAccent key="glow" icon={<Sparkles size={14} />}>
                Natural Glow
              </RevealAccent>
            )}
          </AnimatePresence>
          <RevealWord>Real</RevealWord>
          <RevealWord>People</RevealWord>
        </motion.h2>
      </LayoutGroup>
    </div>
  );
}

function Testimonials() {
  const loop = [...TESTIMONIALS, ...TESTIMONIALS];
  return (
    <section id="reviews" className="overflow-hidden bg-[#f8ece0] py-24">
      <motion.p
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.5 }}
        className="mb-3 text-center text-xs font-semibold uppercase tracking-[0.3em] text-[#c99a5b]"
      >
        Client Love
      </motion.p>

      <div className="mb-14">
        <RealResultsHeading />
      </div>

      <div className="flex w-max animate-[marquee_36s_linear_infinite] gap-6 px-6">
        {loop.map((t, i) => (
          <div
            key={`${t.name}-${i}`}
            className="w-80 shrink-0 rounded-3xl border border-rose-100 bg-white p-6 shadow-sm"
          >
            <div className="mb-3 flex gap-0.5 text-[#d4a373]">
              {Array.from({ length: 5 }).map((_, j) => (
                <Star key={j} size={14} fill="currentColor" strokeWidth={0} />
              ))}
            </div>
            <p className="text-sm leading-relaxed text-slate-600">&ldquo;{t.quote}&rdquo;</p>
            <p className="mt-4 font-display text-xs uppercase tracking-wide text-[#2b2620]">{t.name}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function Footer({ onBook }) {
  return (
    <footer className="relative overflow-hidden bg-[#2b2620] px-6 py-16 text-white">
      <div className="absolute inset-0">
        <img src={IMG.hotStones} alt="" className="h-full w-full object-cover opacity-[0.12]" />
        <div className="absolute inset-0 bg-[#2b2620]" style={{ opacity: 0.85 }} />
      </div>

      <div className="relative mx-auto grid max-w-6xl grid-cols-1 gap-10 sm:grid-cols-3">
        <div>
          <div className="mb-3 flex items-center gap-2">
            <Sparkles size={18} className="text-[#d4a373]" />
            <span className="font-display text-sm uppercase tracking-tight">Glow Aesthetics &amp; MedSpa</span>
          </div>
          <p className="text-sm leading-relaxed text-white/60">Boutique medical aesthetics, personalized to you.</p>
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
          <button
            type="button"
            onClick={onBook}
            className="mt-4 inline-block rounded-full bg-white/10 px-5 py-2 font-medium text-white transition hover:bg-white/20"
          >
            Book Consultation
          </button>
        </div>
      </div>
      <p className="relative mx-auto mt-12 max-w-6xl border-t border-white/10 pt-6 text-xs text-white/40">
        © {new Date().getFullYear()} Glow Aesthetics & MedSpa. All rights reserved.
      </p>
    </footer>
  );
}

function ChatPanel({ messages, input, setInput, isTyping, onSend, onBookingIntent, suggestedPrompts }) {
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

  return (
    <div className="flex min-h-0 flex-1 flex-col">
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
