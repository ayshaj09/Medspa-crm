import { X } from 'lucide-react';

const MAX_WIDTH = {
  md: 'max-w-lg',
  xl: 'max-w-5xl',
};

export default function Modal({ open, onClose, title, children, footer, size = 'md' }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]" onClick={onClose} />
      <div
        className={`relative z-10 flex max-h-[90vh] w-full ${MAX_WIDTH[size] || MAX_WIDTH.md} animate-fade-in flex-col rounded-2xl border border-champagne-300/60 bg-white shadow-glass`}
      >
        <div className="flex items-center justify-between border-b border-champagne-200 px-6 py-5">
          <h2 className="font-serif text-2xl font-semibold text-ink">{title}</h2>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-ink-400 transition hover:bg-champagne-100 hover:text-ink"
          >
            <X size={18} />
          </button>
        </div>
        <div className="scrollbar-thin flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-champagne-200 px-6 py-4">{footer}</div>}
      </div>
    </div>
  );
}
