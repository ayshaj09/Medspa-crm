import { DollarSign, Users, TrendingUp, MailWarning } from 'lucide-react';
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
import { kpis, revenueTrend } from '../data/mockData.js';

const currency = (n) => `$${n.toLocaleString()}`;

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Revenue"
          value={currency(kpis.totalRevenue)}
          delta={{ positive: true, value: '12.4%' }}
          icon={DollarSign}
          tone="sage"
        />
        <StatCard
          label="Active Leads"
          value={kpis.activeLeads}
          delta={{ positive: true, value: '8' }}
          icon={Users}
        />
        <StatCard
          label="Consultation Conversion"
          value={`${kpis.conversionRate}%`}
          delta={{ positive: true, value: '2.1%' }}
          icon={TrendingUp}
          tone="sage"
        />
        <StatCard
          label="Bounced Email Rate"
          value={`${kpis.bouncedEmailRate}%`}
          delta={{ positive: false, value: '0.4%' }}
          icon={MailWarning}
          tone="danger"
        />
      </div>

      <div className="glass-card p-6">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 className="font-serif text-xl font-semibold text-ink">Revenue vs. Campaign Spend</h2>
            <p className="text-sm text-ink-400">Last 7 months</p>
          </div>
        </div>

        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={revenueTrend} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#C98A79" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#C98A79" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="spendFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3F8F5F" stopOpacity={0.25} />
                  <stop offset="100%" stopColor="#3F8F5F" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="#EAE1CF" />
              <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fill: '#6B6B6B', fontSize: 12 }} />
              <YAxis
                tickLine={false}
                axisLine={false}
                tick={{ fill: '#6B6B6B', fontSize: 12 }}
                tickFormatter={(v) => `$${v / 1000}k`}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: 12,
                  border: '1px solid #EAE1CF',
                  fontSize: 13,
                }}
                formatter={(value) => currency(value)}
              />
              <Legend wrapperStyle={{ fontSize: 13 }} />
              <Area
                type="monotone"
                dataKey="revenue"
                name="Revenue"
                stroke="#B76E79"
                strokeWidth={2.5}
                fill="url(#revenueFill)"
              />
              <Area
                type="monotone"
                dataKey="campaignSpend"
                name="Campaign Spend"
                stroke="#3F8F5F"
                strokeWidth={2.5}
                fill="url(#spendFill)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
