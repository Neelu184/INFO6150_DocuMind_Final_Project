import axios from 'axios';

// All requests go to /api (Vite proxies to Express in dev; same origin in production). Cookies carry the session.
const api = axios.create({ baseURL: '/api', withCredentials: true });

// Turn any failure into a readable message (and field errors, when the server sends them).
export const errMsg = (e) => {
  const d = e?.response?.data;
  if (d?.errors?.length) return d.errors.map((x) => x.message).join(' · ');
  return d?.message || (e?.code === 'ERR_NETWORK' ? 'Cannot reach the server. Is the API running on port 5000?' : e?.message || 'Something went wrong');
};
export const fieldErrors = (e) => Object.fromEntries((e?.response?.data?.errors || []).map((x) => [x.field, x.message]));

export const fmtSize = (b = 0) => (b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(0)} KB` : `${(b / 1048576).toFixed(1)} MB`);
export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const fmtDateTime = (d) => (d ? new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');

export default api;
