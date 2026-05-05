/* js/api.js
   Central fetch wrapper: attaches Bearer token, handles 401 → refresh → retry */

const API_BASE = 'https://backend-riq9.onrender.com';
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

  const response = await fetch(`${API_BASE}${path}`, fetchOptions);
  if (!response.ok && response.status !== 401) {
    const errorPayload = await response.text();
    let errorInfo = {};
    try { errorInfo = JSON.parse(errorPayload); } catch (_) { errorInfo = { message: errorPayload || response.statusText }; }
    const errorMessage = errorInfo.error?.message || errorInfo.message || response.statusText || 'API request failed';
    console.error('API error', { url: `${API_BASE}${path}`, status: response.status, body: errorInfo });
    throw new Error(`API request failed: ${errorMessage}`);
  }

  let retryResponse = response;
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
      retryResponse = await fetch(`${API_BASE}${path}`, { ...options, headers, credentials: 'include', _retry: true });
    } catch (err) {
      processQueue(err, null);
      tokenStore.clear();
      if (!_isLoggingOut) {
        _isLoggingOut = true;
        fetch(`${API_BASE}/api/v1/auth/logout`, { method: 'POST', credentials: 'include' })
          .catch(() => {})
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

  return retryResponse;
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
