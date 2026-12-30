// 75 -> "1:15", 3700 -> "1:01:40"
export const formatClock = (seconds) => {
  const total = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
};

// 45 -> "45s", 720 -> "12m", 4800 -> "1h 20m"
export const formatLength = (seconds) => {
  const total = Math.round(seconds || 0);
  if (total < 60) return `${total}s`;
  const minutes = Math.round(total / 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
};

export const plural = (count, word) => `${(count || 0).toLocaleString()} ${word}${count === 1 ? '' : 's'}`;

const dateFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
export const formatDate = (value) => (value ? dateFormat.format(new Date(value)) : '');

export const firstName = (name) => (name || '').trim().split(/\s+/)[0] || '';

export const errorMessage = (error, fallback) => {
  if (error?.response?.data?.message) return error.response.data.message;
  if (error?.request && !error.response) return "Can't reach the server. Check your connection and try again.";
  return fallback;
};
