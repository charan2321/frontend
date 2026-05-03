/* js/main.js */

/* ============================================================
   THEME
   ============================================================ */
function setTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('ls-theme', theme);
}
window.setTheme = setTheme; // Make global for Vite
// Boot: restore saved theme
const savedTheme = localStorage.getItem('ls-theme') || 'light';
setTheme(savedTheme);

// Auth state is shared across module scripts.
window.currentUser = null;

// Disable right click globally
document.addEventListener('contextmenu', event => event.preventDefault());

/* ============================================================
   NAVIGATION
   ============================================================ */
function show(pageId, linkEl) {
  // Start performance loader
  const loader = document.getElementById('loader');
  if (loader) {
    loader.classList.add('loading');
    setTimeout(() => loader.classList.remove('loading'), 600);
  }

  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  
  const targetPage = document.getElementById(pageId);
  if (targetPage) {
    targetPage.classList.add('active');
  } 
  
  document.querySelectorAll('.nav-links a').forEach(a => a.classList.remove('active'));
  if (linkEl) linkEl.classList.add('active');
  window.scrollTo({ top: 0, behavior: 'smooth' });

  // Load profile data if needed
  if (pageId === 'profile' && typeof loadProfile === 'function') {
    loadProfile();
  }
  
  // Close mobile menu
  document.getElementById('mobileMenu').classList.remove('open');
}
window.show = show; // Make global for Vite

/* AI Voice Assistant */
let isSpeaking = false;
function toggleVoice() {
  const btn = document.getElementById('voiceBtn');
  if (isSpeaking) {
    window.speechSynthesis.cancel();
    isSpeaking = false;
    btn.textContent = '🔊 AI Read Aloud';
    btn.style.background = 'transparent';
  } else {
    const title = document.getElementById('readerTitle').textContent;
    const page  = document.getElementById('pageCountLabel')?.textContent || '';
    const text  = `Reading ${title}. ${page}. Beginning automated narration.`;
    
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.9;
    utterance.pitch = 1.1;
    utterance.onend = () => {
      isSpeaking = false;
      btn.textContent = '🔊 AI Read Aloud';
      btn.style.background = 'transparent';
    };
    
    window.speechSynthesis.speak(utterance);
    isSpeaking = true;
    btn.textContent = '🛑 Stop Reading';
    btn.style.background = 'var(--bg-warm)';
  }
}

function toggleMenu() {
  document.getElementById('mobileMenu').classList.toggle('open');
}

/* ============================================================
   TOAST NOTIFICATION
   ============================================================ */
function showToast(msg, type='success') {
  const t = document.getElementById('toast');
  if(!t) return;
  t.textContent = msg;
  t.className = 'toast ' + type + ' show';
  setTimeout(() => t.className = 'toast', 3200);
}
window.showToast = showToast;

/* ============================================================
   AUTH STATE (Mock for now until Phase 2)
   ============================================================ */
let currentUser = null;

function setLoggedIn(user) {
  window.currentUser = user;
  const profileLink = document.getElementById('profileNavLink');
  if (profileLink) {
    profileLink.textContent = `Hello, ${user.name.split(' ')[0]}`;
    profileLink.style.display = '';
  }
  
  document.getElementById('signinNavBtn').style.display = 'none';
  document.getElementById('signupNavBtn').style.display = 'none';
  const safeSetDisplay = (id, display) => {
    const el = document.getElementById(id);
    if (el) el.style.display = display;
  };

  if (user.role === 'admin') {
    safeSetDisplay('adminNavLink', '');
  }
  
  // Mobile UI
  const mobProfile = document.getElementById('mobProfileLink');
  if (mobProfile) {
    mobProfile.textContent = `Profile (${user.name})`;
    mobProfile.style.display = '';
  }
  
  safeSetDisplay('mobSignin', 'none');
  safeSetDisplay('mobSignup', 'none');
  safeSetDisplay('mobLogout', '');
}
window.setLoggedIn = setLoggedIn;

function handleLogout() {
  currentUser = null;
  const safeSetDisplay = (id, display) => {
    const el = document.getElementById(id);
    if (el) el.style.display = display;
  };
  
  safeSetDisplay('signinNavBtn', '');
  safeSetDisplay('signupNavBtn', '');
  safeSetDisplay('profileNavLink', 'none');
  safeSetDisplay('adminNavLink', 'none');
  safeSetDisplay('mobSignin', '');
  safeSetDisplay('mobSignup', '');
  safeSetDisplay('mobProfileLink', 'none');
  safeSetDisplay('mobLogout', 'none');
  
  show('home', null);
  showToast('You have been signed out.', 'success');
}

// Session recovery on boot
window.addEventListener('DOMContentLoaded', async () => {
  // If we don't have an access token in memory, try to refresh it using the cookie
  if (!tokenStore.hasToken()) {
    try {
      // apiGet will trigger a /refresh call in api.js because of the 401 response from /me
      const res = await apiGet('/api/v1/users/me');
      if (res.success) {
        setLoggedIn(res.data);
        // If we are on the profile page, load the data
        if (document.getElementById('profile').classList.contains('active')) {
          loadProfile();
        }
      }
    } catch (e) {
      // Refresh failed or no cookie, stay logged out
    }
  }
});

// Event Listeners added to remove inline JS
document.addEventListener('DOMContentLoaded', () => {
  // Navigation
  document.querySelectorAll('[data-page]').forEach(el => {
    el.addEventListener('click', function(e) {
      e.preventDefault();
      if (typeof show === 'function') show(this.getAttribute('data-page'), this);
    });
  });

  // Mobile Navigation
  document.querySelectorAll('[data-mob-page]').forEach(el => {
    el.addEventListener('click', function(e) {
      e.preventDefault();
      if (typeof show === 'function') show(this.getAttribute('data-mob-page'), null);
      if (typeof toggleMenu === 'function') toggleMenu();
    });
  });

  // Logo
  const logoBtn = document.getElementById('logoBtn');
  if (logoBtn) {
    logoBtn.addEventListener('click', () => {
      if (typeof show === 'function') show('home', null);
    });
  }

  // Hamburger
  const hamburger = document.getElementById('hamburger');
  if (hamburger) {
    hamburger.addEventListener('click', () => {
      if (typeof toggleMenu === 'function') toggleMenu();
    });
  }

  // Auth Forms Toggle
  document.querySelectorAll('[data-auth-form]').forEach(el => {
    el.addEventListener('click', function(e) {
      e.preventDefault();
      if (typeof showAuthForm === 'function') showAuthForm(this.getAttribute('data-auth-form'));
    });
  });

  // Auth Submit
  document.querySelectorAll('[data-auth-submit]').forEach(el => {
    el.addEventListener('submit', function(e) {
      if (typeof handleAuth === 'function') handleAuth(e, this.getAttribute('data-auth-submit'));
    });
  });

  // Resend OTP
  const resendOtpBtn = document.getElementById('resendOtpBtn');
  if (resendOtpBtn) {
    resendOtpBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (typeof resendOtp === 'function') resendOtp();
    });
  }

  // Verify OTP
  const verifyOtpForm = document.getElementById('verifyOtpForm');
  if (verifyOtpForm) {
    verifyOtpForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (typeof handleVerifyOtp === 'function') handleVerifyOtp(e);
    });
  }

  // Logout (Mobile)
  const mobLogoutBtn = document.getElementById('mobLogoutBtn');
  if (mobLogoutBtn) {
    mobLogoutBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (typeof handleLogout === 'function') handleLogout();
      if (typeof toggleMenu === 'function') toggleMenu();
    });
  }

  // Logout
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (typeof handleLogout === 'function') handleLogout();
    });
  }

  // Reader Close
  const closeReaderBtn = document.getElementById('closeReaderBtn');
  if (closeReaderBtn) {
    closeReaderBtn.addEventListener('click', (e) => {
      if (typeof closeReader === 'function') closeReader();
    });
  }

  // Voice Toggle
  const toggleVoiceBtn = document.getElementById('toggleVoiceBtn');
  if (toggleVoiceBtn) {
    toggleVoiceBtn.addEventListener('click', (e) => {
      if (typeof toggleVoice === 'function') toggleVoice();
    });
  }

  // Save Settings
  const saveSettingsBtn = document.getElementById('saveSettingsBtn');
  if (saveSettingsBtn) {
    saveSettingsBtn.addEventListener('click', (e) => {
      if (typeof saveSettings === 'function') saveSettings();
    });
  }

  // Process Payment
  const processPaymentBtn = document.getElementById('processPaymentBtn');
  if (processPaymentBtn) {
    processPaymentBtn.addEventListener('click', (e) => {
      if (typeof processPayment === 'function') processPayment();
    });
  }

  // FAQ Toggle
  document.querySelectorAll('[data-faq-toggle="true"]').forEach(el => {
    el.addEventListener('click', function() {
      if (typeof toggleFaq === 'function') toggleFaq(this);
    });
  });
});
