export default function StatCard({ label, value, delta, icon: Icon, tone = 'rosegold' }) {
  const iconTone =
    tone === 'sage' ? 'bg-sage-100 text-sage-600' : tone === 'danger' ? 'bg-red-100 text-red-600' : 'bg-rosegold-100 text-rosegold-600';

  return (
    <div className="glass-card group p-5 transition-transform duration-200 hover:-translate-y-0.5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-ink-400">{label}</p>
          <p className="mt-2 font-serif text-3xl font-semibold text-ink">{value}</p>
        </div>
        {Icon && (
          <span className={`rounded-xl p-2.5 ${iconTone}`}>
            <Icon size={18} />
          </span>
        )}
      </div>
      {delta && (
        <p className={`mt-3 text-xs font-medium ${delta.positive ? 'text-sage-600' : 'text-red-600'}`}>
          {delta.positive ? '+' : ''}
          {delta.value} vs last month
        </p>
      )}
    </div>
  );
}
