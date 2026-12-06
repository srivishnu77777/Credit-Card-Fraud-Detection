export const PCA_FEATURES = Array.from({ length: 28 }, (_, i) => `V${i + 1}`);

export const ALL_FEATURES = ['Time', ...PCA_FEATURES, 'Amount'];

export const HIGH_SIGNAL_PCA = new Set(['V17', 'V14', 'V12', 'V10', 'V16']);

export function createZeroFeatures() {
  const obj = { Time: 0, Amount: 0 };
  for (const key of PCA_FEATURES) {
    obj[key] = 0;
  }
  return obj;
}

export function formatAmount(value) {
  const num = Number(value ?? 0);
  return `€${num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatPercent(prob, decimals = 2) {
  const num = Number(prob ?? 0) * 100;
  return `${num.toFixed(decimals)}%`;
}

export function formatNumber(value) {
  return Number(value ?? 0).toLocaleString('en-US');
}

export function formatTimestamp(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function shortId(id) {
  if (!id) return '—';
  return id.length > 12 ? `${id.slice(0, 8)}…${id.slice(-4)}` : id;
}
