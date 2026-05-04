/* js/api.js
   Central fetch wrapper: attaches Bearer token, handles 401 → refresh → retry */

const API_BASE = (
  typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_BASE
    ? import.meta.env.VITE_API_BASE
    : 'https://backend-riq9.onrender.com'
);
let _isRefreshing = false;
let _pendingQueue = [];
let _isLoggingOut = false;

function processQueue(error, token) {
  _pendingQueue.forEach(({ resolve, reject }) => {
    if (error) reject(error);
    else resolve(token);
  });
  _pendingQueue = [];
}

async function apiFetch(path, options = {}) {
  const token = tokenStore.get();
  const isFormData = options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers || {}),
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const fetchOptions = { ...options, headers, credentials: 'include' };
  delete fetchOptions._retry;
  let response = await fetch(`${API_BASE}${path}`, fetchOptions);

  // 401 → try refresh once
  if (response.status === 401 && !options._retry) {
    if (_isRefreshing) {
      return new Promise((resolve, reject) => {
        _pendingQueue.push({ resolve, reject });
      }).then(newToken => {
        headers['Authorization'] = `Bearer ${newToken}`;
        return fetch(`${API_BASE}${path}`, { ...options, headers, credentials: 'include' });
      });
    }

    _isRefreshing = true;
    try {
      const refreshRes = await fetch(`${API_BASE}/api/v1/auth/refresh`, {
        method: 'POST',
        credentials: 'include'
      });
      if (!refreshRes.ok) throw new Error('Refresh failed');
      const refreshData = await refreshRes.json();
      const newToken = refreshData.data.accessToken;
      tokenStore.set(newToken);
      processQueue(null, newToken);
      headers['Authorization'] = `Bearer ${newToken}`;
      return fetch(`${API_BASE}${path}`, { ...options, headers, credentials: 'include', _retry: true });
    } catch (err) {
      processQueue(err, null);
      tokenStore.clear();
      // Guard: only call logout once, use raw fetch (not apiFetch) to avoid loops
      if (!_isLoggingOut) {
        _isLoggingOut = true;
        fetch(`${API_BASE}/api/v1/auth/logout`, { method: 'POST', credentials: 'include' })
          .catch(() => {}) // ignore errors
          .finally(() => {
            _isLoggingOut = false;
            if (typeof handleLogout === 'function') handleLogout();
          });
      }
      throw err;
    } finally {
      _isRefreshing = false;
    }
  }

  return response;
}

async function apiGet(path) {
  const res = await apiFetch(path);
  return res.json();
}

async function apiPost(path, body) {
  const res = await apiFetch(path, { method: 'POST', body: JSON.stringify(body) });
  return res.json();
}

async function apiPatch(path, body) {
  const res = await apiFetch(path, { method: 'PATCH', body: JSON.stringify(body) });
  return res.json();
}

window.apiFetch = apiFetch;
window.apiGet = apiGet;
window.apiPost = apiPost;
window.apiPatch = apiPatch;
