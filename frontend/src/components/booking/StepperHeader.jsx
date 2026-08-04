import { ArrowLeft, Sparkles } from 'lucide-react';

const STEPS = ['chat', 'intake', 'confirmation'];

export default function StepperHeader({ workspace, step, onBack, onBook }) {
  const stepIndex = STEPS.indexOf(step);

  return (
    <div className="shrink-0 rounded-t-3xl bg-gradient-to-r from-slate-900 via-slate-900 to-indigo-950 px-5 pb-4 pt-5 text-white">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {step === 'intake' ? (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to chat"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
            >
              <ArrowLeft size={16} />
            </button>
          ) : (
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-400 to-rose-400">
              <Sparkles size={15} className="text-white" />
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold leading-tight">{workspace?.name || 'MedSpa Concierge'}</p>
            <p className="truncate text-[11px] text-slate-300">
              {step === 'chat' && 'Online now · Usually replies instantly'}
              {step === 'intake' && 'Almost there — a few quick details'}
              {step === 'confirmation' && "You're all set"}
            </p>
          </div>
        </div>

        {step !== 'confirmation' && (
          <button
            type="button"
            onClick={onBook}
            className="shrink-0 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/20"
          >
            {step === 'chat' ? 'Book now' : 'Booking'}
          </button>
        )}
      </div>

      <div className="mt-4 flex items-center gap-1.5">
        {STEPS.map((s, i) => (
          <div
            key={s}
            className={`h-1 flex-1 rounded-full transition-colors duration-300 ${
              i <= stepIndex ? 'bg-gradient-to-r from-indigo-400 to-rose-400' : 'bg-white/15'
            }`}
          />
        ))}
      </div>
    </div>
  );
}
