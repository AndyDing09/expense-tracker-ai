'use client';

import { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { Expense, CATEGORY_COLORS, Category } from '../types/expense';
import {
  formatCurrency,
  getTotalByCategory,
  getMonthlyTotals,
  getCurrentMonthExpenses,
} from '../lib/utils';
import { TrendingUp, Wallet, Calendar, Tag, Share2 } from 'lucide-react';
import ExportHub from './ExportHub';

interface Props {
  expenses: Expense[];
}

function StatCard({
  icon,
  label,
  value,
  sub,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
  color: string;
}) {
  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-5 flex items-start gap-4">
      <div className={`p-2.5 rounded-xl ${color} shrink-0`}>{icon}</div>
      <div className="min-w-0">
        <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">{label}</p>
        <p className="text-2xl font-bold text-gray-900 mt-0.5 truncate">{value}</p>
        {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

interface TooltipProps {
  active?: boolean;
  payload?: { value: number }[];
  label?: string;
}

const CustomTooltip = ({ active, payload, label }: TooltipProps) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl shadow-lg px-3 py-2 text-sm">
        <p className="font-medium text-gray-700">{label}</p>
        <p className="text-indigo-600 font-semibold">{formatCurrency(payload[0].value)}</p>
      </div>
    );
  }
  return null;
};

export default function Dashboard({ expenses }: Props) {
  const [hubOpen, setHubOpen] = useState(false);
  const thisMonth = useMemo(() => getCurrentMonthExpenses(expenses), [expenses]);
  const totalAll = useMemo(() => expenses.reduce((s, e) => s + e.amount, 0), [expenses]);
  const totalMonth = useMemo(() => thisMonth.reduce((s, e) => s + e.amount, 0), [thisMonth]);
  const byCategory = useMemo(() => getTotalByCategory(expenses), [expenses]);
  const monthlyTotals = useMemo(() => getMonthlyTotals(expenses), [expenses]);

  const topCategory = useMemo(() => {
    const entries = Object.entries(byCategory);
    if (entries.length === 0) return null;
    return entries.reduce((a, b) => (b[1] > a[1] ? b : a));
  }, [byCategory]);

  const pieData = useMemo(
    () =>
      Object.entries(byCategory)
        .sort(([, a], [, b]) => b - a)
        .map(([name, value]) => ({ name, value })),
    [byCategory]
  );

  if (expenses.length === 0) {
    return (
      <div className="text-center py-20 text-gray-400">
        <div className="text-5xl mb-4">📊</div>
        <p className="text-base font-medium text-gray-500">No data to display yet</p>
        <p className="text-sm mt-1">Add some expenses to see your analytics</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex justify-end">
        <button
          onClick={() => setHubOpen(true)}
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white text-sm font-semibold rounded-xl transition-all shadow-sm"
        >
          <Share2 className="h-4 w-4" />
          Export Hub
        </button>
      </div>

      <ExportHub
        expenses={expenses}
        isOpen={hubOpen}
        onClose={() => setHubOpen(false)}
      />

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={<Wallet className="h-5 w-5 text-indigo-600" />}
          label="Total Spent"
          value={formatCurrency(totalAll)}
          sub={`${expenses.length} expenses`}
          color="bg-indigo-50"
        />
        <StatCard
          icon={<Calendar className="h-5 w-5 text-emerald-600" />}
          label="This Month"
          value={formatCurrency(totalMonth)}
          sub={`${thisMonth.length} expenses`}
          color="bg-emerald-50"
        />
        <StatCard
          icon={<TrendingUp className="h-5 w-5 text-violet-600" />}
          label="Avg per Expense"
          value={expenses.length > 0 ? formatCurrency(totalAll / expenses.length) : '$0'}
          color="bg-violet-50"
        />
        <StatCard
          icon={<Tag className="h-5 w-5 text-amber-600" />}
          label="Top Category"
          value={topCategory ? topCategory[0] : '—'}
          sub={topCategory ? formatCurrency(topCategory[1]) : undefined}
          color="bg-amber-50"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly spending bar chart */}
        {monthlyTotals.length > 0 && (
          <div className="bg-white border border-gray-200 rounded-2xl p-5">
            <h3 className="text-sm font-semibold text-gray-700 mb-4">Monthly Spending</h3>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={monthlyTotals} barSize={32}>
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 11, fill: '#9ca3af' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#9ca3af' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`}
                />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="total" fill="#6366f1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Category pie chart */}
        {pieData.length > 0 && (
          <div className="bg-white border border-gray-200 rounded-2xl p-5">
            <h3 className="text-sm font-semibold text-gray-700 mb-4">Spending by Category</h3>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={90}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {pieData.map((entry) => (
                    <Cell
                      key={entry.name}
                      fill={CATEGORY_COLORS[entry.name as Category] ?? '#6b7280'}
                    />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => [formatCurrency(Number(value)), 'Amount']}
                  contentStyle={{
                    borderRadius: '0.75rem',
                    border: '1px solid #e5e7eb',
                    fontSize: '0.8125rem',
                  }}
                />
                <Legend
                  iconType="circle"
                  iconSize={8}
                  wrapperStyle={{ fontSize: '0.8125rem', paddingTop: '8px' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Category breakdown table */}
      <div className="bg-white border border-gray-200 rounded-2xl p-5">
        <h3 className="text-sm font-semibold text-gray-700 mb-4">Category Breakdown</h3>
        <div className="space-y-3">
          {Object.entries(byCategory)
            .sort(([, a], [, b]) => b - a)
            .map(([cat, amount]) => {
              const pct = totalAll > 0 ? (amount / totalAll) * 100 : 0;
              return (
                <div key={cat}>
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="font-medium text-gray-700">{cat}</span>
                    <div className="flex items-center gap-3">
                      <span className="text-gray-400">{pct.toFixed(1)}%</span>
                      <span className="font-semibold text-gray-900 tabular-nums w-24 text-right">
                        {formatCurrency(amount)}
                      </span>
                    </div>
                  </div>
                  <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: CATEGORY_COLORS[cat as Category] ?? '#6b7280',
                      }}
                    />
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}
