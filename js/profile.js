/* js/profile.js — Load user data, subscription timer, activity */

let _timerInterval = null;
let _pingInterval  = null;
let _currentReadingBookId = null;

async function loadProfile() {
  if (!tokenStore.hasToken()) return;
  
  // Update UI immediately if we have cached user data
  if (currentUser) {
    updateProfileUI(currentUser);
  }

  try {
    // Fetch all profile data in parallel for speed
    const [meRes, activityRes, statsRes] = await Promise.all([
      apiGet('/api/v1/users/me'),
      apiGet('/api/v1/users/me/activity'),
      apiGet('/api/v1/users/me/stats')
    ]);

    if (meRes.success) {
      currentUser = meRes.data;
      updateProfileUI(currentUser);
      setLoggedIn(currentUser); // update navbar name immediately
    }

    if (activityRes.success) {
      renderActivityGrid(activityRes.data || []);
    }

    if (statsRes.success) {
      updateStatsUI(statsRes.data);
    }

  } catch(e) {
    console.error('Profile load error', e);
  }
}
window.loadProfile = loadProfile; // Make global for Vite

function updateProfileUI(user) {
  const pName  = document.getElementById('profileName');
  const pEmail = document.getElementById('profileEmail');
  const pAvatar = document.getElementById('profileAvatar');
  const pBadge  = document.getElementById('profileBadge');
  const sName   = document.getElementById('settingsName');
  const sEmail  = document.getElementById('settingsEmail');

  if (pName)  pName.textContent  = user.name;
  if (pEmail) pEmail.textContent = user.email + ' · Member since ' + new Date(user.createdAt).toLocaleString('en-IN', { month:'short', year:'numeric' });
  if (pAvatar) pAvatar.textContent = user.name.charAt(0).toUpperCase();
  if (sName)  sName.value  = user.name;
  if (sEmail) sEmail.value = user.email;

  renderSubscriptionBanner(user.subscription);
  renderPurchases(user.purchasedBooks || []);

  if (pBadge) {
    if (user.subscription?.isActive) {
      pBadge.textContent = '⭐ ' + (user.subscription.plan === '60day' ? 'Premium' : 'Standard') + ' Member';
      pBadge.classList.remove('inactive');
    } else {
      pBadge.textContent = '📚 Free Member';
      pBadge.classList.add('inactive');
    }
  }
}

function renderActivityGrid(activity) {
  const grid = document.getElementById('activityGrid');
  if (!grid) return;
  const activeDates = new Set(activity.map(a => new Date(a.date).toDateString()));
  grid.innerHTML = '';
  for (let i = 34; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const cell = document.createElement('div');
    cell.className = 'activity-cell';
    cell.title = d.toLocaleDateString('en-IN');
    if (activeDates.has(d.toDateString())) cell.classList.add('active-day');
    if (i === 0) cell.classList.add('today');
    grid.appendChild(cell);
  }
}

function updateStatsUI(stats) {
  const streakEl  = document.getElementById('statStreak');
  const hoursEl   = document.getElementById('statHours');
  const booksEl   = document.getElementById('statBooks');
  if (streakEl) streakEl.textContent = stats.streak + ' Day' + (stats.streak !== 1 ? 's' : '');
  if (hoursEl)  hoursEl.textContent  = stats.hoursRead + 'h';
  if (booksEl)  booksEl.textContent  = stats.booksRead;
}

function renderSubscriptionBanner(sub) {
  const banner = document.getElementById('subBanner');
  const timer  = document.getElementById('timerDisplay');
  const subLabel = document.getElementById('subLabel');
  const subInfo  = document.getElementById('subInfo');
  if (!banner) return;

  if (_timerInterval) clearInterval(_timerInterval);

  if (sub && sub.isActive && sub.endDate) {
    banner.classList.remove('no-sub');
    if (subLabel) subLabel.textContent = sub.plan === '60day' ? '⭐ Premium Plan Active' : '📘 Standard Plan Active';
    if (subInfo)  subInfo.textContent  = 'Full library access until ' + new Date(sub.endDate).toLocaleDateString('en-IN');
    startTimer(sub.endDate, timer);
  } else {
    banner.classList.add('no-sub');
    if (subLabel) subLabel.textContent = 'No Active Subscription';
    if (subInfo)  subInfo.textContent  = 'Upgrade to access the full library.';
    if (timer) timer.textContent = '—';
  }
}

function startTimer(endDateISO, el) {
  if (!el) return;
  function tick() {
    const diff = new Date(endDateISO) - Date.now();
    if (diff <= 0) {
      clearInterval(_timerInterval);
      el.textContent = 'Expired';
      loadProfile(); // refresh banner
      return;
    }
    const days  = Math.floor(diff / 86400000);
    const hrs   = Math.floor((diff % 86400000) / 3600000);
    const mins  = Math.floor((diff % 3600000) / 60000);
    const secs  = Math.floor((diff % 60000) / 1000);
    el.textContent = `${days}d ${hrs}h ${mins}m ${secs}s`;
  }
  tick();
  _timerInterval = setInterval(tick, 1000);
}

function renderPurchases(books) {
  const list = document.getElementById('purchasesList');
  if (!list) return;
  if (!books.length) {
    list.innerHTML = '<div class="empty-state"><div class="empty-icon">📚</div><p>No individual books purchased yet.</p></div>';
    return;
  }
  list.innerHTML = books.map(b => `
    <div class="purchase-item">
      <div class="pi-icon" style="background:var(--bg-warm)">📖</div>
      <div class="pi-info"><h4>${b.title || 'Book'}</h4><small>${b.language || ''} · Purchased</small></div>
    </div>
  `).join('');
}

async function loadActivity() {
  const grid = document.getElementById('activityGrid');
  if (!grid) return;
  try {
    const data = await apiGet('/api/v1/users/me/activity');
    if (!data.success) return;
    const activity = data.data || [];
    const activeDates = new Set(activity.map(a => new Date(a.date).toDateString()));

    // Show last 35 days
    grid.innerHTML = '';
    for (let i = 34; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const cell = document.createElement('div');
      cell.className = 'activity-cell';
      cell.title = d.toLocaleDateString('en-IN');
      if (activeDates.has(d.toDateString())) cell.classList.add('active-day');
      if (i === 0) cell.classList.add('today');
      grid.appendChild(cell);
    }
  } catch(e) {
    grid.innerHTML = '<small style="color:var(--text-light);font-size:0.75rem">Activity data unavailable</small>';
  }
}

async function loadStats() {
  try {
    const data = await apiGet('/api/v1/users/me/stats');
    if (!data.success) return;
    const { streak, hoursRead, booksRead } = data.data;

    const streakEl  = document.getElementById('statStreak');
    const hoursEl   = document.getElementById('statHours');
    const booksEl   = document.getElementById('statBooks');
    if (streakEl) streakEl.textContent = streak + ' Day' + (streak !== 1 ? 's' : '');
    if (hoursEl)  hoursEl.textContent  = hoursRead + 'h';
    if (booksEl)  booksEl.textContent  = booksRead;
  } catch(e) { /* silently skip */ }
}

// Called when reader opens — pings backend every 5 minutes
function startActivityPing(bookId) {
  _currentReadingBookId = bookId;
  stopActivityPing(); // clear any existing
  // Immediate first ping
  apiPost('/api/v1/users/me/activity/ping', { bookId }).catch(() => {});
  _pingInterval = setInterval(() => {
    if (tokenStore.hasToken()) {
      apiPost('/api/v1/users/me/activity/ping', { bookId: _currentReadingBookId }).catch(() => {});
    }
  }, 5 * 60 * 1000); // every 5 minutes
}
window.startActivityPing = startActivityPing; // Make global for Vite

function stopActivityPing() {
  if (_pingInterval) { clearInterval(_pingInterval); _pingInterval = null; }
}
window.stopActivityPing = stopActivityPing; // Make global for Vite

async function saveSettings() {
  const newName = document.getElementById('settingsName').value.trim();
  if (!newName) { showToast('Name cannot be empty.', 'error'); return; }
  try {
    const data = await apiPatch('/api/v1/users/me', { name: newName });
    if (!data.success) { showToast(data.error?.message || 'Update failed.', 'error'); return; }
    currentUser.name = newName;
    document.getElementById('profileName').textContent = newName;
    document.getElementById('profileAvatar').textContent = newName.charAt(0).toUpperCase();
    showToast('Settings saved ✓', 'success');
  } catch(e) {
    showToast('Could not save. Is the server running?', 'error');
  }
}
window.saveSettings = saveSettings; // Make global for Vite
