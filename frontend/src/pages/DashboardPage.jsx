import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Database,
  Percent,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import StatCard from '../components/StatCard';
import { PredictionBadge } from '../components/StatusBadge';
import {
  formatAmount,
  formatNumber,
  formatPercent,
  formatTimestamp,
  shortId,
} from '../utils/formatters';

const TOOLTIP_STYLE = {
  backgroundColor: '#0b152c',
  border: '1px solid #1e335c',
  borderRadius: '0.75rem',
  color: '#f1f5f9',
  fontSize: '12px',
};

export default function DashboardPage({ analytics, loading, error, onNavigate }) {
  const live = analytics?.live_transactions || {
    total_transactions: 0,
    genuine_transactions: 0,
    fraudulent_transactions: 0,
    fraud_detection_rate_pct: 0,
    average_amount: 0,
    average_fraud_probability: 0,
    recent_transactions: [],
  };
  const recent = live.recent_transactions || [];
  const edaBuckets = analytics?.eda_report?.amount_buckets || [];
  const bestModel = analytics?.model_metrics?.best_model;

  const pieData = [
    { name: 'Genuine', value: live.genuine_transactions, color: '#10b981' },
    { name: 'Fraudulent', value: live.fraudulent_transactions, color: '#ef4444' },
  ].filter((item) => item.value > 0);

  const recentChartData = [...recent]
    .reverse()
    .map((tx, index) => ({
      label: `#${index + 1}`,
      id: shortId(tx.id),
      amount: Number(tx.transaction_amount),
      probabilityPct: Number((Number(tx.fraud_probability) * 100).toFixed(2)),
      isFraud: Number(tx.prediction) === 1,
    }));

  return (
    <div className="space-y-6">
      {/* Intro / Quick action banner */}
      <div className="rounded-2xl border border-blue-500/20 bg-gradient-to-r from-[#0e1d3d] via-[#0b1630] to-[#0a1328] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-400">
            Live Fraud Monitoring Overview
          </p>
          <h2 className="text-xl font-semibold text-white">
            Credit Card Transaction Risk Console
          </h2>
          <p className="text-sm text-slate-300 max-w-2xl">
            Monitor predictions stored in Supabase in real time using our{' '}
            <span className="text-blue-300 font-medium">
              {bestModel?.display_name || 'Random Forest (Class-Weighted)'}
            </span>{' '}
            model. Educational demonstration only.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('detect')}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-500 transition-colors shrink-0"
        >
          <span>Analyze Transaction</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Total Transactions"
          value={loading ? '—' : formatNumber(live.total_transactions)}
          subtitle={`Avg amount: ${formatAmount(live.average_amount)}`}
          icon={Database}
          accent="blue"
        />
        <StatCard
          title="Genuine Transactions"
          value={loading ? '—' : formatNumber(live.genuine_transactions)}
          subtitle="Classified as legitimate (0)"
          icon={CheckCircle2}
          accent="emerald"
        />
        <StatCard
          title="Fraudulent Transactions"
          value={loading ? '—' : formatNumber(live.fraudulent_transactions)}
          subtitle="Flagged as potential fraud (1)"
          icon={ShieldAlert}
          accent="rose"
        />
        <StatCard
          title="Fraud Detection Rate"
          value={loading ? '—' : `${Number(live.fraud_detection_rate_pct).toFixed(2)}%`}
          subtitle={`Avg risk score: ${formatPercent(live.average_fraud_probability)}`}
          icon={Percent}
          accent="amber"
        />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Genuine vs Fraudulent Pie */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-800/90 bg-[#0b152c] p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-white">
                Genuine vs. Fraudulent (Live)
              </h3>
              <p className="text-xs text-slate-400">
                Distribution across stored Supabase predictions
              </p>
            </div>
          </div>

          {pieData.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-center">
              <AlertTriangle className="h-8 w-8 text-slate-500 mb-2" />
              <p className="text-sm text-slate-300 font-medium">No transactions analyzed yet</p>
              <p className="text-xs text-slate-400 mt-1 max-w-xs">
                Run a prediction in Transaction Detection to populate live distribution charts.
              </p>
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={86}
                    paddingAngle={4}
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    formatter={(val, name) => [`${val} tx`, name]}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center justify-center gap-6 text-xs">
            <div className="flex items-center gap-2 text-slate-300">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              <span>Genuine ({live.genuine_transactions})</span>
            </div>
            <div className="flex items-center gap-2 text-slate-300">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
              <span>Fraudulent ({live.fraudulent_transactions})</span>
            </div>
          </div>
        </div>

        {/* Transaction Analytics Chart */}
        <div className="lg:col-span-3 rounded-2xl border border-slate-800/90 bg-[#0b152c] p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-white">
                {recentChartData.length > 0
                  ? 'Recent Analyzed Risk Scores (%)'
                  : 'ULB Dataset Fraud Rate by Amount Bucket (%)'}
              </h3>
              <p className="text-xs text-slate-400">
                {recentChartData.length > 0
                  ? 'Estimated fraud probability for the latest Supabase predictions'
                  : 'Baseline fraud percentage across transaction amounts in creditcard.csv'}
              </p>
            </div>
            <TrendingUp className="h-4 w-4 text-blue-400" />
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {recentChartData.length > 0 ? (
                <BarChart data={recentChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="label" stroke="#94a3b8" fontSize={12} />
                  <YAxis stroke="#94a3b8" fontSize={12} domain={[0, 100]} unit="%" />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    formatter={(val) => [`${val}%`, 'Fraud Probability']}
                    labelFormatter={(label, payload) => {
                      const item = payload?.[0]?.payload;
                      return item
                        ? `Tx ${label} (${item.id}) • ${formatAmount(item.amount)}`
                        : label;
                    }}
                  />
                  <Bar dataKey="probabilityPct" radius={[6, 6, 0, 0]}>
                    {recentChartData.map((entry, idx) => (
                      <Cell
                        key={`${entry.id}-${idx}`}
                        fill={entry.isFraud ? '#ef4444' : '#3b82f6'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              ) : (
                <BarChart data={edaBuckets}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="range" stroke="#94a3b8" fontSize={12} />
                  <YAxis stroke="#94a3b8" fontSize={12} unit="%" />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    formatter={(val) => [`${val}%`, 'Dataset Fraud Rate']}
                  />
                  <Bar dataKey="fraud_rate_pct" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Transactions Table */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#0b152c] overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800/80">
          <div>
            <h3 className="text-sm font-semibold text-white">Recent Transaction Activity</h3>
            <p className="text-xs text-slate-400">
              Latest predictions persisted in Supabase PostgreSQL
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="text-xs font-medium text-blue-400 hover:text-blue-300 transition-colors"
          >
            View all history →
          </button>
        </div>

        {recent.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-medium text-slate-300">
              No saved predictions in Supabase yet.
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Go to Transaction Detection and test a sample transaction to see live history here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#081024] text-xs uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-5 py-3">Transaction ID</th>
                  <th className="px-5 py-3">Amount</th>
                  <th className="px-5 py-3">Prediction</th>
                  <th className="px-5 py-3">Fraud Probability</th>
                  <th className="px-5 py-3">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {recent.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-300">
                      {shortId(tx.id)}
                    </td>
                    <td className="px-5 py-3.5 font-medium text-white tabular-nums">
                      {formatAmount(tx.transaction_amount)}
                    </td>
                    <td className="px-5 py-3.5">
                      <PredictionBadge prediction={tx.prediction} label={tx.label} />
                    </td>
                    <td className="px-5 py-3.5 tabular-nums text-slate-200">
                      {formatPercent(tx.fraud_probability)}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-400">
                      {formatTimestamp(tx.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
