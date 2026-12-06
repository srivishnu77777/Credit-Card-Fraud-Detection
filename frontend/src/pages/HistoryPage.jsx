import React, { useCallback, useEffect, useState } from 'react';
import {
  Filter,
  History as HistoryIcon,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { fetchTransactions } from '../api/client';
import { PredictionBadge } from '../components/StatusBadge';
import {
  formatAmount,
  formatPercent,
  formatTimestamp,
  shortId,
} from '../utils/formatters';

export default function HistoryPage({ refreshTrigger, onNavigate }) {
  const [transactions, setTransactions] = useState([]);
  const [dbConfigured, setDbConfigured] = useState(true);
  const [statusMessage, setStatusMessage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [filterClass, setFilterClass] = useState('all'); // 'all' | '0' | '1'
  const [selectedTx, setSelectedTx] = useState(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const predictionParam =
        filterClass === '0' ? 0 : filterClass === '1' ? 1 : null;
      const res = await fetchTransactions({
        limit: 200,
        prediction: predictionParam,
        search,
      });
      setDbConfigured(Boolean(res.database_configured));
      setTransactions(res.transactions || []);
      setStatusMessage(res.message || null);
    } catch (err) {
      setError(err.message || 'Failed to load transaction history.');
    } finally {
      setLoading(false);
    }
  }, [filterClass, search]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory, refreshTrigger]);

  return (
    <div className="space-y-6">
      {/* Controls bar */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#0b152c] p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by ID, amount, or Genuine / Fraudulent..."
            className="w-full rounded-xl border border-slate-700/80 bg-[#081024] pl-10 pr-4 py-2 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-1 rounded-xl border border-slate-800 bg-[#081024] p-1">
            <Filter className="h-3.5 w-3.5 text-slate-400 ml-2 mr-1" />
            {[
              { id: 'all', label: 'All' },
              { id: '0', label: 'Genuine' },
              { id: '1', label: 'Fraudulent' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterClass(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  filterClass === tab.id
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={loadHistory}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/60 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700/70 transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* Selected transaction detail drawer/card */}
      {selectedTx && (
        <div className="rounded-2xl border border-blue-500/30 bg-[#0e1a36] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-blue-400">
                Selected Record Details
              </span>
              <PredictionBadge prediction={selectedTx.prediction} label={selectedTx.label} />
            </div>
            <p className="font-mono text-xs text-slate-300 break-all">
              ID: {selectedTx.id}
            </p>
            <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-300">
              <span>
                Amount: <strong className="text-white">{formatAmount(selectedTx.transaction_amount)}</strong>
              </span>
              <span>
                Fraud Probability:{' '}
                <strong className="text-white">{formatPercent(selectedTx.fraud_probability)}</strong>
              </span>
              <span>
                Saved At: <strong className="text-white">{formatTimestamp(selectedTx.created_at)}</strong>
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSelectedTx(null)}
            className="self-start sm:self-center rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Close details"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Table or Empty State */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#0b152c] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">Saved Prediction Records</h2>
            <p className="text-xs text-slate-400">
              Showing {transactions.length} record{transactions.length === 1 ? '' : 's'} from
              Supabase
            </p>
          </div>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-400">
            Loading transaction history from Supabase...
          </div>
        ) : transactions.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <HistoryIcon className="h-10 w-10 text-slate-600 mx-auto" />
            <p className="text-sm font-medium text-slate-200">
              {!dbConfigured
                ? 'Supabase is not configured'
                : search || filterClass !== 'all'
                  ? 'No transactions match your current search or filter'
                  : 'No prediction history saved yet'}
            </p>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              {statusMessage ||
                'Run a prediction in Transaction Detection to store and inspect transaction results here.'}
            </p>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('detect')}
                className="inline-flex items-center rounded-xl bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-500 transition-colors"
              >
                Go to Transaction Detection
              </button>
            )}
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
                  <th className="px-5 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {transactions.map((tx) => (
                  <tr
                    key={tx.id}
                    onClick={() => setSelectedTx(tx)}
                    className={`cursor-pointer transition-colors ${
                      selectedTx?.id === tx.id
                        ? 'bg-blue-600/15'
                        : 'hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-300" title={tx.id}>
                      {shortId(tx.id)}
                    </td>
                    <td className="px-5 py-3.5 font-medium text-white tabular-nums">
                      {formatAmount(tx.transaction_amount)}
                    </td>
                    <td className="px-5 py-3.5">
                      <PredictionBadge prediction={tx.prediction} label={tx.label} />
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-20 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              Number(tx.prediction) === 1 ? 'bg-rose-500' : 'bg-emerald-500'
                            }`}
                            style={{
                              width: `${Math.min(100, Math.max(3, Number(tx.fraud_probability) * 100))}%`,
                            }}
                          />
                        </div>
                        <span className="text-xs font-mono text-slate-200 tabular-nums">
                          {formatPercent(tx.fraud_probability)}
                        </span>
                      </div>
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
