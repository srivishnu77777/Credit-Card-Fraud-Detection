import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, Award, BarChart2, Database } from 'lucide-react';
import StatCard from '../components/StatCard';
import { formatAmount, formatNumber, formatPercent } from '../utils/formatters';

const TOOLTIP_STYLE = {
  backgroundColor: '#0b152c',
  border: '1px solid #1e335c',
  borderRadius: '0.75rem',
  color: '#f1f5f9',
  fontSize: '12px',
};

export default function AnalyticsPage({ analytics, loading, error }) {
  const live = analytics?.live_transactions || {
    total_transactions: 0,
    genuine_transactions: 0,
    fraudulent_transactions: 0,
    fraud_detection_rate_pct: 0,
    average_amount: 0,
    average_fraud_probability: 0,
    recent_transactions: [],
  };

  const eda = analytics?.eda_report || {};
  const modelMetrics = analytics?.model_metrics || {};
  const models = modelMetrics.models || [];
  const amountBuckets = eda.amount_buckets || [];
  const hourly = eda.hourly_distribution || [];
  const topCorrelations = eda.top_feature_correlations || [];

  const livePieData = [
    { name: 'Genuine', value: live.genuine_transactions, color: '#10b981' },
    { name: 'Fraudulent', value: live.fraudulent_transactions, color: '#ef4444' },
  ].filter((d) => d.value > 0);

  const liveBarData = [...(live.recent_transactions || [])]
    .reverse()
    .map((tx, idx) => ({
      name: `Tx ${idx + 1}`,
      amount: Number(tx.transaction_amount),
      probPct: Number((Number(tx.fraud_probability) * 100).toFixed(2)),
    }));

  const modelComparisonData = models.map((m) => ({
    name:
      m.model_key === 'logistic_regression_balanced'
        ? 'LR (Balanced)'
        : m.model_key === 'logistic_regression_smote'
          ? 'LR (SMOTE)'
          : m.model_key === 'decision_tree_balanced'
            ? 'Decision Tree'
            : 'Random Forest',
    Precision: Number((m.precision * 100).toFixed(1)),
    Recall: Number((m.recall * 100).toFixed(1)),
    F1: Number((m.f1_score * 100).toFixed(1)),
    'PR-AUC': Number((m.pr_auc * 100).toFixed(1)),
  }));

  return (
    <div className="space-y-8">
      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* SECTION 1: LIVE TRANSACTION STATISTICS (SUPABASE) */}
      <section className="space-y-4">
        <div className="flex items-center gap-2.5">
          <Database className="h-5 w-5 text-blue-400" />
          <div>
            <h2 className="text-base font-semibold text-white">
              Live Analyzed Transaction Statistics (Supabase)
            </h2>
            <p className="text-xs text-slate-400">
              Computed solely from real predictions saved in your database — separate from offline ML benchmarks
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            title="Live Analyzed"
            value={loading ? '—' : formatNumber(live.total_transactions)}
            subtitle="Saved predictions in DB"
            icon={Activity}
            accent="blue"
          />
          <StatCard
            title="Live Genuine / Fraud"
            value={
              loading
                ? '—'
                : `${live.genuine_transactions} / ${live.fraudulent_transactions}`
            }
            subtitle={`Detection rate: ${Number(live.fraud_detection_rate_pct).toFixed(2)}%`}
            icon={BarChart2}
            accent="emerald"
          />
          <StatCard
            title="Live Avg Amount"
            value={loading ? '—' : formatAmount(live.average_amount)}
            subtitle="Across saved predictions"
            accent="cyan"
          />
          <StatCard
            title="Live Avg Fraud Risk"
            value={loading ? '—' : formatPercent(live.average_fraud_probability)}
            subtitle="Mean predicted probability"
            accent="amber"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-slate-800/90 bg-[#0b152c] p-5">
            <h3 className="text-sm font-semibold text-white mb-1">
              Live Genuine vs. Fraudulent Breakdown
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Predictions persisted in Supabase PostgreSQL
            </p>
            {livePieData.length === 0 ? (
              <div className="h-60 flex items-center justify-center text-xs text-slate-400">
                No live predictions recorded yet.
              </div>
            ) : (
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={livePieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={4}
                    >
                      {livePieData.map((item) => (
                        <Cell key={item.name} fill={item.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-800/90 bg-[#0b152c] p-5">
            <h3 className="text-sm font-semibold text-white mb-1">
              Recent Live Amounts & Fraud Probabilities
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Transaction amount (EUR) vs. predicted fraud probability (%)
            </p>
            {liveBarData.length === 0 ? (
              <div className="h-60 flex items-center justify-center text-xs text-slate-400">
                Submit predictions in Transaction Detection to see live trends.
              </div>
            ) : (
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={liveBarData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                    <YAxis stroke="#94a3b8" fontSize={12} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend />
                    <Bar dataKey="amount" name="Amount (EUR)" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="probPct" name="Fraud Prob (%)" fill="#ef4444" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* SECTION 2: MODEL EVALUATION METRICS & ULB DATASET EDA */}
      <section className="space-y-4 pt-4 border-t border-slate-800/80">
        <div className="flex items-center gap-2.5">
          <Award className="h-5 w-5 text-emerald-400" />
          <div>
            <h2 className="text-base font-semibold text-white">
              Offline ML Model Evaluation & ULB Dataset EDA
            </h2>
            <p className="text-xs text-slate-400">
              Evaluated on the held-out stratified test split (56,746 rows, 95 frauds) from creditcard.csv
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Model Evaluation Metrics Comparison */}
          <div className="rounded-2xl border border-slate-800/90 bg-[#0b152c] p-5">
            <h3 className="text-sm font-semibold text-white mb-1">
              Model Performance Comparison (%)
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Comparing Precision, Recall, F1-Score, and PR-AUC across all 4 trained pipelines
            </p>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={modelComparisonData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={12} domain={[0, 100]} unit="%" />
                  <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(val) => `${val}%`} />
                  <Legend />
                  <Bar dataKey="Precision" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Recall" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="F1" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="PR-AUC" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Fraud rate by amount bucket */}
          <div className="rounded-2xl border border-slate-800/90 bg-[#0b152c] p-5">
            <h3 className="text-sm font-semibold text-white mb-1">
              Dataset Fraud Rate by Transaction Amount (EUR)
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Share of fraudulent transactions within each amount bracket (EDA report)
            </p>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={amountBuckets}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="range" stroke="#94a3b8" fontSize={12} />
                  <YAxis stroke="#94a3b8" fontSize={12} unit="%" />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    formatter={(val, name) =>
                      name === 'fraud_rate_pct' ? [`${val}%`, 'Fraud Rate'] : [val, name]
                    }
                  />
                  <Bar
                    dataKey="fraud_rate_pct"
                    name="Fraud Rate (%)"
                    fill="#3b82f6"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Hourly distribution */}
          <div className="rounded-2xl border border-slate-800/90 bg-[#0b152c] p-5">
            <h3 className="text-sm font-semibold text-white mb-1">
              Hourly Fraud Count vs. Hour of Day (ULB Dataset)
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Fraudulent incidents observed across the 24-hour cycle
            </p>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={hourly}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="hour" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={12} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Area
                    type="monotone"
                    dataKey="fraud"
                    name="Fraud Cases"
                    stroke="#ef4444"
                    fill="#ef4444"
                    fillOpacity={0.2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Top correlated PCA features */}
          <div className="rounded-2xl border border-slate-800/90 bg-[#0b152c] p-5">
            <h3 className="text-sm font-semibold text-white mb-1">
              Top 10 Features Correlated with Fraud
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Absolute Pearson correlation magnitude with target Class
            </p>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topCorrelations} layout="vertical" margin={{ left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis type="number" stroke="#94a3b8" fontSize={11} domain={[0, 0.35]} />
                  <YAxis type="category" dataKey="feature" stroke="#94a3b8" fontSize={12} width={45} />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    formatter={(_, __, item) => [
                      item?.payload?.correlation,
                      'Pearson Correlation',
                    ]}
                  />
                  <Bar dataKey="abs_correlation" name="|Correlation|" radius={[0, 6, 6, 0]}>
                    {topCorrelations.map((entry) => (
                      <Cell
                        key={entry.feature}
                        fill={entry.correlation < 0 ? '#3b82f6' : '#06b6d4'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
