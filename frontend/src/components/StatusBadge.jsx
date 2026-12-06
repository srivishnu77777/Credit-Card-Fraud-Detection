import React from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';

export function PredictionBadge({ prediction, label }) {
  const isFraud = Number(prediction) === 1;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium border ${
        isFraud
          ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
          : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
      }`}
    >
      {isFraud ? (
        <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />
      ) : (
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
      )}
      <span>{label || (isFraud ? 'Fraudulent' : 'Genuine')}</span>
    </span>
  );
}

export function RiskBadge({ riskLevel }) {
  const styles = {
    High: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    Medium: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    Low: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium border ${
        styles[riskLevel] || styles.Low
      }`}
    >
      {riskLevel} Risk
    </span>
  );
}
