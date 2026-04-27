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

/* ============================================================
   AUTH STATE (Mock for now until Phase 2)
   ============================================================ */
let currentUser = null;

function setLoggedIn(user) {
  currentUser = user;
  const profileLink = document.getElementById('profileNavLink');
  if (profileLink) {
    profileLink.textContent = `Hello, ${user.name.split(' ')[0]}`;
    profileLink.style.display = '';
  }
  
  document.getElementById('signinNavBtn').style.display = 'none';
  document.getElementById('signupNavBtn').style.display = 'none';
  
  if (user.role === 'admin') {
    document.getElementById('adminNavLink').style.display = '';
  }
  
  // Mobile UI
  const mobProfile = document.getElementById('mobProfileLink');
  if (mobProfile) {
    mobProfile.textContent = `Profile (${user.name})`;
    mobProfile.style.display = '';
  }
  
  document.getElementById('mobSignin').style.display = 'none';
  document.getElementById('mobSignup').style.display = 'none';
  document.getElementById('mobLogout').style.display = '';
}

function handleLogout() {
  currentUser = null;
  document.getElementById('signinNavBtn').style.display = '';
  document.getElementById('signupNavBtn').style.display = '';
  document.getElementById('profileNavLink').style.display = 'none';
  document.getElementById('adminNavLink').style.display = 'none';
  document.getElementById('mobSignin').style.display = '';
  document.getElementById('mobSignup').style.display = '';
  document.getElementById('mobProfileLink').style.display = 'none';
  document.getElementById('mobLogout').style.display = 'none';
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
