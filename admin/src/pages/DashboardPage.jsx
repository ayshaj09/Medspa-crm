import { useEffect, useState } from 'react';
import { DollarSign, Users, TrendingUp, MailWarning, Loader2 } from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import StatCard from '../components/ui/StatCard.jsx';
import { fetchDashboardOverview } from '../lib/api.js';

const currency = (n) => `$${n.toLocaleString()}`;

export default function DashboardPage() {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetchDashboardOverview()
      .then((data) => {
        if (!cancelled) setOverview(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="glass-card flex items-center justify-center gap-2 py-16 text-sm text-ink-400">
        <Loader2 size={16} className="animate-spin" /> Loading overview…
      </div>
    );
  }

  if (error) {
    return <div className="glass-card px-5 py-8 text-center text-sm text-red-600">{error}</div>;
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Revenue" value={currency(overview.totalRevenue)} icon={DollarSign} tone="sage" />
        <StatCard label="Active Leads" value={overview.activeLeads} icon={Users} />
        <StatCard
          label="Lead-to-Won Conversion"
          value={`${overview.conversionRate}%`}
          icon={TrendingUp}
          tone="sage"
        />
        <StatCard
          label="Bounced Email Rate"
          value={`${overview.bouncedEmailRate}%`}
          icon={MailWarning}
          tone="danger"
        />
      </div>

      <div className="glass-card p-6">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 className="font-serif text-xl font-semibold text-ink">Revenue & New Leads</h2>
            <p className="text-sm text-ink-400">Last 7 months</p>
          </div>
        </div>

        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={overview.revenueTrend} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#C98A79" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#C98A79" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="leadsFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3F8F5F" stopOpacity={0.25} />
                  <stop offset="100%" stopColor="#3F8F5F" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="#EAE1CF" />
              <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fill: '#6B6B6B', fontSize: 12 }} />
              <YAxis
                yAxisId="revenue"
                tickLine={false}
                axisLine={false}
                tick={{ fill: '#6B6B6B', fontSize: 12 }}
                tickFormatter={(v) => `$${v / 1000}k`}
              />
              <YAxis yAxisId="leads" orientation="right" tickLine={false} axisLine={false} tick={{ fill: '#6B6B6B', fontSize: 12 }} allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  borderRadius: 12,
                  border: '1px solid #EAE1CF',
                  fontSize: 13,
                }}
                formatter={(value, name) => (name === 'Revenue' ? currency(value) : value)}
              />
              <Legend wrapperStyle={{ fontSize: 13 }} />
              <Area
                yAxisId="revenue"
                type="monotone"
                dataKey="revenue"
                name="Revenue"
                stroke="#B76E79"
                strokeWidth={2.5}
                fill="url(#revenueFill)"
              />
              <Area
                yAxisId="leads"
                type="monotone"
                dataKey="newLeads"
                name="New Leads"
                stroke="#3F8F5F"
                strokeWidth={2.5}
                fill="url(#leadsFill)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
