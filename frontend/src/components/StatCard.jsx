import React from 'react';

const ACCENT_MAP = {
  blue: 'bg-blue-500/15 text-blue-400 border-blue-500/25',
  emerald: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25',
  rose: 'bg-rose-500/15 text-rose-400 border-rose-500/25',
  amber: 'bg-amber-500/15 text-amber-400 border-amber-500/25',
  cyan: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/25',
};

export default function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  accent = 'blue',
}) {
  const accentClasses = ACCENT_MAP[accent] || ACCENT_MAP.blue;

  return (
    <div className="rounded-2xl border border-slate-800/90 bg-[#0b152c] p-5 shadow-sm hover:border-slate-700/90 transition-colors duration-150">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            {title}
          </p>
          <p className="text-2xl sm:text-3xl font-semibold tracking-tight text-white tabular-nums">
            {value}
          </p>
          {subtitle && (
            <p className="text-xs text-slate-400 truncate">{subtitle}</p>
          )}
        </div>
        {Icon && (
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${accentClasses}`}
          >
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </div>
  );
}
