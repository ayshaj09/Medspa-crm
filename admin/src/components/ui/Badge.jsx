const TONES = {
  neutral: 'bg-champagne-200 text-ink-600',
  success: 'bg-sage-100 text-sage-600',
  warning: 'bg-rosegold-100 text-rosegold-700',
  danger: 'bg-red-100 text-red-700',
  info: 'bg-stone-200 text-ink-600',
};

export default function Badge({ tone = 'neutral', children }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${TONES[tone] || TONES.neutral}`}
    >
      {children}
    </span>
  );
}
