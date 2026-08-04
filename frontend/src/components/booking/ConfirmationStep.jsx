import { CheckCircle2, MessageCircleMore } from 'lucide-react';

export default function ConfirmationStep({ patient, onStartOver }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
      <div className="animate-slide-up flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-indigo-100 to-rose-100">
        <CheckCircle2 size={32} className="text-indigo-600" />
      </div>

      <h2 className="animate-slide-up mt-5 text-lg font-semibold text-slate-900">
        {patient?.firstName ? `Thanks, ${patient.firstName}!` : "You're all set!"}
      </h2>

      <p className="animate-slide-up mt-2 max-w-xs text-sm leading-relaxed text-slate-500">
        Your details have been saved and our team has been notified. We'll reach out shortly at{' '}
        <span className="font-medium text-slate-700">{patient?.email || patient?.phone}</span> to confirm your
        appointment.
      </p>

      <div className="animate-slide-up mt-6 w-full max-w-xs space-y-2 rounded-2xl border border-slate-100 bg-slate-50 px-4 py-4 text-left text-xs text-slate-600">
        <p className="font-semibold text-slate-700">What happens next</p>
        <ul className="space-y-1.5">
          <li>• A team member reviews your request within one business day</li>
          <li>• You'll get a call or text to lock in a time that works</li>
          <li>• Any pre-visit instructions will be sent ahead of your appointment</li>
        </ul>
      </div>

      <button
        type="button"
        onClick={onStartOver}
        className="mt-6 flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
      >
        <MessageCircleMore size={14} />
        Have another question? Chat with us
      </button>
    </div>
  );
}
