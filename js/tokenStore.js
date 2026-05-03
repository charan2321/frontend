/* js/tokenStore.js
   Access token stored in-memory ONLY — never localStorage or cookie.
   This is the single source of truth for the JWT access token. */

const tokenStore = (() => {
  let _accessToken = null;

  return {
    get() { return _accessToken; },
    set(token) { _accessToken = token; },
    clear() { _accessToken = null; },
    hasToken() { return !!_accessToken; }
  };
})();

// Expose for other module scripts and inline handlers
window.tokenStore = tokenStore;
export default tokenStore;
