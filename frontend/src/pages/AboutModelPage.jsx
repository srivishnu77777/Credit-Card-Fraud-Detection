import React from 'react';
import {
  AlertCircle,
  Cpu,
  Database,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import { formatNumber } from '../utils/formatters';

export default function AboutModelPage({ analytics }) {
  const modelMetrics = analytics?.model_metrics || {};
  const dataset = modelMetrics.dataset || {};
  const bestModel = modelMetrics.best_model || {};
  const models = modelMetrics.models || [];
  const edaClean = analytics?.eda_report?.clean_summary || {};

  return (
    <div className="space-y-6">
      {/* Project summary */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#0b152c] p-6 space-y-3">
        <div className="flex items-center gap-2.5 text-blue-400">
          <ShieldCheck className="h-5 w-5" />
          <h2 className="text-lg font-semibold text-white">
            About Credit Card Fraud Detection Using Machine Learning
          </h2>
        </div>
        <p className="text-sm leading-relaxed text-slate-300">
          This full-stack educational application demonstrates how supervised machine learning
          identifies potentially fraudulent credit card transactions. Incoming transactions are
          validated by a FastAPI backend, transformed with the exact{' '}
          <span className="font-mono text-blue-300">RobustScaler</span> preprocessing fitted on
          the training split, scored by a trained{' '}
          <span className="font-medium text-white">
            {bestModel.display_name || 'Random Forest (Class-Weighted)'}
          </span>{' '}
          pipeline, and logged to a Supabase PostgreSQL database.
        </p>
      </div>

      {/* Dataset + Model grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-800/90 bg-[#0b152c] p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Database className="h-5 w-5 text-cyan-400" />
            <h3 className="text-base font-semibold text-white">
              ULB Dataset & 30 Input Features
            </h3>
          </div>
          <ul className="space-y-2.5 text-sm text-slate-300">
            <li>
              <strong className="text-white">Source:</strong> ULB Machine Learning Group Credit Card
              Fraud dataset (<span className="font-mono">creditcard.csv</span>).
            </li>
            <li>
              <strong className="text-white">Records:</strong>{' '}
              {formatNumber(dataset.raw_rows || 284807)} raw transactions →{' '}
              {formatNumber(dataset.duplicates_removed || 1081)} exact duplicates removed →{' '}
              <span className="text-blue-300 font-medium">
                {formatNumber(dataset.clean_rows || 283726)} unique transactions
              </span>
              .
            </li>
            <li>
              <strong className="text-white">Class Imbalance:</strong>{' '}
              {formatNumber(edaClean.genuine_count || 283253)} genuine (0) vs.{' '}
              {formatNumber(edaClean.fraud_count || 473)} fraudulent (1), or{' '}
              <span className="text-amber-300 font-medium">
                {edaClean.fraud_percentage || 0.1667}%
              </span>{' '}
              fraud.
            </li>
            <li>
              <strong className="text-white">30 Features:</strong>{' '}
              <span className="font-mono text-blue-300">Time</span> (seconds elapsed),{' '}
              <span className="font-mono text-blue-300">Amount</span> (transaction value in EUR),
              and <span className="font-mono text-blue-300">V1–V28</span> (28 anonymized PCA
              components).
            </li>
          </ul>
        </div>

        <div className="rounded-2xl border border-slate-800/90 bg-[#0b152c] p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Cpu className="h-5 w-5 text-emerald-400" />
            <h3 className="text-base font-semibold text-white">
              Selected Model: {bestModel.display_name || 'Random Forest (Class-Weighted)'}
            </h3>
          </div>
          <ul className="space-y-2.5 text-sm text-slate-300">
            <li>
              <strong className="text-white">Train / Test Split:</strong> Stratified 80/20 split (
              {formatNumber(dataset.train_rows || 226980)} train /{' '}
              {formatNumber(dataset.test_rows || 56746)} test) performed before any scaling or
              resampling to prevent data leakage.
            </li>
            <li>
              <strong className="text-white">Preprocessing:</strong>{' '}
              <span className="font-mono text-blue-300">RobustScaler</span> fitted strictly on{' '}
              <span className="font-mono">Time</span> and <span className="font-mono">Amount</span>{' '}
              inside the training pipeline.
            </li>
            <li>
              <strong className="text-white">Imbalance Strategy:</strong>{' '}
              <span className="font-mono text-blue-300">
                {bestModel.imbalance_strategy || "class_weight='balanced_subsample'"}
              </span>{' '}
              — penalizes missed fraud cases heavily without fabricating test rows.
            </li>
            <li>
              <strong className="text-white">Selection Criterion:</strong> Highest{' '}
              <strong className="text-emerald-300">Precision-Recall AUC</strong> (
              {bestModel.pr_auc ?? '0.8046'}) and <strong className="text-emerald-300">F1-Score</strong>{' '}
              ({bestModel.f1_score ?? '0.8166'}), never accuracy alone.
            </li>
          </ul>
        </div>
      </div>

      {/* Actual evaluation metrics table */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#0b152c] overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800/80 flex items-center gap-2.5">
          <Layers className="h-4 w-4 text-blue-400" />
          <div>
            <h3 className="text-sm font-semibold text-white">
              Actual Test-Set Evaluation Metrics (56,746 Held-Out Rows, 95 Frauds)
            </h3>
            <p className="text-xs text-slate-400">
              Loaded directly from ml/artifacts/model_metrics.json
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#081024] text-xs uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-5 py-3">Model</th>
                <th className="px-5 py-3">Imbalance Method</th>
                <th className="px-5 py-3">Precision</th>
                <th className="px-5 py-3">Recall</th>
                <th className="px-5 py-3">F1-Score</th>
                <th className="px-5 py-3">ROC-AUC</th>
                <th className="px-5 py-3">PR-AUC</th>
                <th className="px-5 py-3">Confusion Matrix (TN / FP / FN / TP)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {models.map((m) => {
                const isWinner = m.model_key === bestModel.model_key;
                const cm = m.confusion_matrix || {};
                return (
                  <tr
                    key={m.model_key}
                    className={isWinner ? 'bg-emerald-500/10' : 'hover:bg-slate-800/30'}
                  >
                    <td className="px-5 py-3.5 font-medium text-white">
                      {m.display_name}
                      {isWinner && (
                        <span className="ml-2 rounded-full bg-emerald-500/20 border border-emerald-500/40 px-2 py-0.5 text-[10px] text-emerald-300">
                          Selected
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-300 font-mono">
                      {m.imbalance_strategy}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-slate-200">{m.precision}</td>
                    <td className="px-5 py-3.5 font-mono text-slate-200">{m.recall}</td>
                    <td className="px-5 py-3.5 font-mono font-semibold text-white">{m.f1_score}</td>
                    <td className="px-5 py-3.5 font-mono text-slate-200">{m.roc_auc}</td>
                    <td className="px-5 py-3.5 font-mono font-semibold text-blue-300">{m.pr_auc}</td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-300">
                      {formatNumber(cm.tn)} / {formatNumber(cm.fp)} / {formatNumber(cm.fn)} /{' '}
                      {formatNumber(cm.tp)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Limitations */}
      <div className="rounded-2xl border border-amber-500/25 bg-amber-500/10 p-6 space-y-3">
        <div className="flex items-center gap-2.5 text-amber-300">
          <AlertCircle className="h-5 w-5" />
          <h3 className="text-base font-semibold text-white">
            Model & Dataset Limitations (Important)
          </h3>
        </div>
        <ul className="list-disc pl-5 space-y-2 text-sm text-slate-200">
          <li>
            <strong>Anonymized PCA Features (V1–V28):</strong> Due to cardholder privacy, the ULB
            dataset replaces original attributes (merchant name, location, card type, device) with
            28 Principal Component Analysis numbers. Because of this, human-readable merchant or
            card fields cannot be inferred or displayed.
          </li>
          <li>
            <strong>Precision vs. Recall Trade-Off:</strong> On the held-out test set of 56,746
            transactions, Random Forest achieved 93.24% precision (only 5 false alarms) and 72.63%
            recall (69 of 95 frauds caught, 26 missed). Real banking systems combine ML scores with
            velocity rules, device fingerprinting, and human review.
          </li>
          <li>
            <strong>Static Historical Snapshot:</strong> The ULB dataset captures two days of
            European cardholder transactions from 2013; real-world fraud patterns drift continuously
            over time.
          </li>
          <li>
            <strong>Educational Scope:</strong> This system is built solely as an academic machine
            learning demonstration and is <strong>not</strong> certified for live banking
            authorization.
          </li>
        </ul>
      </div>
    </div>
  );
}
