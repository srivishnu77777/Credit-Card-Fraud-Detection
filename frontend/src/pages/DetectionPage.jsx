import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Info,
  Loader2,
  RotateCcw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { predictTransaction } from '../api/client';
import { PredictionBadge, RiskBadge } from '../components/StatusBadge';
import {
  HIGH_SIGNAL_PCA,
  PCA_FEATURES,
  createZeroFeatures,
  formatAmount,
  formatPercent,
  formatTimestamp,
} from '../utils/formatters';

export default function DetectionPage({ samples = [], onPredictionSuccess }) {
  const [features, setFeatures] = useState(() => createZeroFeatures());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const [activePreset, setActivePreset] = useState(null);

  const handleFieldChange = (name, rawValue) => {
    setFeatures((prev) => ({
      ...prev,
      [name]: rawValue === '' ? '' : rawValue,
    }));
  };

  const applySample = (sample, index) => {
    if (!sample?.features) return;
    setFeatures({ ...sample.features });
    setActivePreset(index);
    setError(null);
  };

  const handleReset = () => {
    setFeatures(createZeroFeatures());
    setActivePreset(null);
    setResult(null);
    setError(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError(null);

    const payload = {};
    for (const key of ['Time', ...PCA_FEATURES, 'Amount']) {
      const parsed = Number(features[key]);
      if (!Number.isFinite(parsed)) {
        setError(`Please enter a valid finite number for ${key}.`);
        return;
      }
      if ((key === 'Time' || key === 'Amount') && parsed < 0) {
        setError(`${key} must be 0 or greater.`);
        return;
      }
      payload[key] = parsed;
    }

    setSubmitting(true);
    try {
      const prediction = await predictTransaction(payload);
      setResult(prediction);
      if (onPredictionSuccess) {
        onPredictionSuccess();
      }
    } catch (err) {
      setError(err.message || 'Prediction request failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const isFraud = result && Number(result.prediction) === 1;

  return (
    <div className="space-y-6">
      {/* Educational schema banner */}
      <div className="rounded-2xl border border-blue-500/25 bg-blue-500/10 p-4 sm:p-5 flex items-start gap-3">
        <Info className="h-5 w-5 text-blue-400 shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm text-slate-200 space-y-1">
          <p className="font-semibold text-white">
            ULB Anonymized PCA Input Schema (30 Features)
          </p>
          <p className="text-slate-300">
            The model expects <span className="font-mono text-blue-300">Time</span>,{' '}
            <span className="font-mono text-blue-300">Amount</span>, and 28 anonymized PCA
            components (<span className="font-mono text-blue-300">V1–V28</span>). These PCA
            features are mathematical projections from the ULB dataset—not merchant names, card
            numbers, or locations. Use the sample presets below or adjust values to test.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Form column */}
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-2 rounded-2xl border border-slate-800/90 bg-[#0b152c] p-5 sm:p-6 space-y-6"
        >
          {/* Presets header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-800/80">
            <div>
              <h2 className="text-base font-semibold text-white">
                Transaction Feature Input
              </h2>
              <p className="text-xs text-slate-400">
                Load an anonymized test-set preset or enter custom feature values
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {samples.map((sample, idx) => {
                const isFraudSample = Number(sample.actual_class) === 1;
                const isSelected = activePreset === idx;
                return (
                  <button
                    key={sample.label}
                    type="button"
                    onClick={() => applySample(sample, idx)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium border transition-colors ${
                      isFraudSample
                        ? isSelected
                          ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                          : 'bg-rose-500/10 border-rose-500/30 text-rose-300 hover:bg-rose-500/20'
                        : isSelected
                          ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                          : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20'
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>
                      {isFraudSample ? 'Fraud Sample Preset' : 'Genuine Sample Preset'}
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/60 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-700/70 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* Primary fields: Time and Amount */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-800 bg-[#081024] p-4">
              <label htmlFor="field-Time" className="block text-xs font-medium text-slate-300 mb-1.5">
                Time (seconds since start, ≥ 0)
              </label>
              <input
                id="field-Time"
                type="number"
                step="any"
                min="0"
                required
                value={features.Time}
                onChange={(e) => handleFieldChange('Time', e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#0b152c] px-3 py-2 text-sm font-mono text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#081024] p-4">
              <label htmlFor="field-Amount" className="block text-xs font-medium text-slate-300 mb-1.5">
                Amount (EUR, ≥ 0)
              </label>
              <input
                id="field-Amount"
                type="number"
                step="any"
                min="0"
                max="1000000"
                required
                value={features.Amount}
                onChange={(e) => handleFieldChange('Amount', e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#0b152c] px-3 py-2 text-sm font-mono text-white focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          {/* V1 - V28 grid */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                PCA Components (V1 – V28)
              </h3>
              <span className="text-[11px] text-blue-300">
                Blue border = top fraud-correlated components
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {PCA_FEATURES.map((name) => {
                const isTopSignal = HIGH_SIGNAL_PCA.has(name);
                return (
                  <div
                    key={name}
                    className={`rounded-xl border p-2.5 ${
                      isTopSignal
                        ? 'border-blue-500/40 bg-blue-950/20'
                        : 'border-slate-800 bg-[#081024]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <label
                        htmlFor={`field-${name}`}
                        className="text-xs font-mono font-medium text-slate-300"
                      >
                        {name}
                      </label>
                      {isTopSignal && (
                        <span className="text-[10px] font-medium text-blue-400">Key</span>
                      )}
                    </div>
                    <input
                      id={`field-${name}`}
                      type="number"
                      step="any"
                      required
                      value={features[name]}
                      onChange={(e) => handleFieldChange(name, e.target.value)}
                      className="w-full rounded-lg border border-slate-700/80 bg-[#0b152c] px-2.5 py-1.5 text-xs font-mono text-slate-100 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
              {error}
            </div>
          )}

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Analyzing Transaction...</span>
                </>
              ) : (
                <span>Run Fraud Prediction</span>
              )}
            </button>
          </div>
        </form>

        {/* Prediction Result Panel */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-800/90 bg-[#0b152c] p-5 sm:p-6">
            <h3 className="text-sm font-semibold text-white mb-4">Prediction Result</h3>

            {!result ? (
              <div className="py-10 text-center space-y-2">
                <ShieldAlert className="h-10 w-10 text-slate-600 mx-auto" />
                <p className="text-sm font-medium text-slate-300">
                  Ready to analyze
                </p>
                <p className="text-xs text-slate-400">
                  Select a sample preset or enter values and click{' '}
                  <span className="text-slate-200">Run Fraud Prediction</span>.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                {/* Main verdict box */}
                <div
                  className={`rounded-2xl border p-4 ${
                    isFraud
                      ? 'border-rose-500/40 bg-rose-500/10'
                      : 'border-emerald-500/40 bg-emerald-500/10'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {isFraud ? (
                      <AlertTriangle className="h-6 w-6 text-rose-400 shrink-0 mt-0.5" />
                    ) : (
                      <CheckCircle2 className="h-6 w-6 text-emerald-400 shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-1">
                      <p
                        className={`text-base font-semibold ${
                          isFraud ? 'text-rose-200' : 'text-emerald-200'
                        }`}
                      >
                        {result.readable_result}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <PredictionBadge prediction={result.prediction} label={result.label} />
                        <RiskBadge riskLevel={result.risk_level} />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Probability gauge */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Estimated Fraud Probability</span>
                    <span className="font-mono font-semibold text-white">
                      {formatPercent(result.fraud_probability)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isFraud
                          ? 'bg-rose-500'
                          : result.fraud_probability >= 0.3
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                      }`}
                      style={{
                        width: `${Math.min(100, Math.max(2, result.fraud_probability * 100))}%`,
                      }}
                    />
                  </div>
                </div>

                {/* Key summary details */}
                <div className="rounded-xl border border-slate-800 bg-[#081024] p-3.5 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Amount Analyzed</span>
                    <span className="font-mono text-white">
                      {formatAmount(result.transaction_amount)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Model Class Output</span>
                    <span className="font-mono text-slate-200">
                      {result.prediction} ({result.label})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Supabase Storage</span>
                    <span className={result.saved_to_db ? 'text-emerald-400' : 'text-amber-300'}>
                      {result.saved_to_db ? 'Saved' : 'Not Saved'}
                    </span>
                  </div>
                  {result.id && (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400 shrink-0">Record ID</span>
                      <span className="font-mono text-[11px] text-slate-300 truncate">
                        {result.id}
                      </span>
                    </div>
                  )}
                  {result.created_at && (
                    <div className="flex justify-between">
                      <span className="text-slate-400">Saved At</span>
                      <span className="text-slate-300">{formatTimestamp(result.created_at)}</span>
                    </div>
                  )}
                </div>

                {/* Explanation */}
                <div className="rounded-xl border border-slate-800/80 bg-[#081024] p-3.5 space-y-1.5">
                  <p className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                    <Database className="h-3.5 w-3.5 text-blue-400" />
                    <span>Model Assessment</span>
                  </p>
                  <p className="text-xs leading-relaxed text-slate-300">
                    {result.explanation}
                  </p>
                </div>

                <p className="text-[11px] leading-relaxed text-slate-400">
                  {result.disclaimer}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
