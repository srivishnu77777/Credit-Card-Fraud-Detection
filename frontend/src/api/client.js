const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'
).replace(/\/+$/, '');

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : null;

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    if (data?.detail) {
      if (Array.isArray(data.detail)) {
        message = data.detail
          .map((item) => {
            const loc = Array.isArray(item.loc) ? item.loc.slice(1).join('.') : '';
            return loc ? `${loc}: ${item.msg}` : item.msg;
          })
          .join(' | ');
      } else {
        message = String(data.detail);
      }
    }
    throw new Error(message);
  }

  return data;
}

export function getApiBaseUrl() {
  return API_BASE_URL;
}

export function fetchHealth() {
  return request('/health');
}

export function predictTransaction(features) {
  return request('/predict', {
    method: 'POST',
    body: JSON.stringify(features),
  });
}

export function fetchTransactions({ limit = 100, offset = 0, prediction = null, search = '' } = {}) {
  const params = new URLSearchParams();
  params.set('limit', String(limit));
  params.set('offset', String(offset));
  if (prediction === 0 || prediction === 1) {
    params.set('prediction', String(prediction));
  }
  if (search.trim()) {
    params.set('search', search.trim());
  }
  return request(`/transactions?${params.toString()}`);
}

export function fetchAnalytics() {
  return request('/analytics');
}
