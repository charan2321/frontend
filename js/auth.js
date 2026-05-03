/* js/auth.js — Sign In, Sign Up, Logout wired to real backend */

function isValidEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e); }

function showErr(inputId, errId) {
  const el = document.getElementById(inputId);
  if (el) el.classList.add('error');
  const err = document.getElementById(errId);
  if (err) err.classList.add('show');
}

function clearErr(inputId) {
  const el = document.getElementById(inputId);
  if (el) { el.classList.remove('error'); el.classList.add('ok'); }
  const err = document.getElementById(inputId + 'Err');
  if (err) err.classList.remove('show');
  const termsErr = document.getElementById('signupTermsErr');
  if (termsErr) termsErr.classList.remove('show');
}

function validateSignupEmail() {
  const v = document.getElementById('signupEmail').value;
  const el = document.getElementById('signupEmail');
  const err = document.getElementById('signupEmailErr');
  if (isValidEmail(v)) { el.classList.remove('error'); el.classList.add('ok'); if (err) err.classList.remove('show'); }
  else { el.classList.remove('ok'); }
}

function toggleEye(inputId, btn) {
  const inp = document.getElementById(inputId);
  if (inp.type === 'password') { inp.type = 'text'; btn.textContent = '🙈'; }
  else { inp.type = 'password'; btn.textContent = '👁'; }
}

function checkStrength(pwd) {
  const fill = document.getElementById('strengthFill');
  const text = document.getElementById('strengthText');
  if (!fill || !text) return;
  let score = 0;
  if (pwd.length >= 8) score++;
  if (/[A-Z]/.test(pwd)) score++;
  if (/[0-9]/.test(pwd)) score++;
  if (/[^A-Za-z0-9]/.test(pwd)) score++;
  const levels = [
    { w:'0%', color:'', label:'' },
    { w:'25%', color:'#e74c3c', label:'Weak' },
    { w:'50%', color:'#e67e22', label:'Fair' },
    { w:'75%', color:'#f1c40f', label:'Good' },
    { w:'100%', color:'#27ae60', label:'Strong' }
  ];
  fill.style.width = levels[score].w;
  fill.style.background = levels[score].color;
  text.textContent = levels[score].label;
  text.style.color = levels[score].color;
}

// Track reset token across steps
let fpResetToken = null;

function handleForgot() {
  const email = document.getElementById('signinEmail').value.trim();
  // Pre-fill if user had already typed their email
  if (email && isValidEmail(email)) {
    document.getElementById('fpEmail').value = email;
  }
  // Reset all steps
  document.getElementById('fpStep1').style.display = 'block';
  document.getElementById('fpStep2').style.display = 'none';
  document.getElementById('fpStep3').style.display = 'none';
  fpResetToken = null;
  show('forgotPwd', null);
}

async function handleFpSend() {
  const email = document.getElementById('fpEmail').value.trim();
  if (!isValidEmail(email)) {
    document.getElementById('fpEmailErr').classList.add('show');
    return;
  }
  document.getElementById('fpEmailErr').classList.remove('show');
  setBtnLoading('fpSendBtn', true, 'Send Reset Code');
  try {
    const data = await apiPost('/api/v1/auth/forgot-password', { email });
    if (!data.success) {
      showToast(data.error?.message || 'Email not found.', 'error');
      return;
    }
    document.getElementById('fpEmailDisplay').textContent = email;
    document.getElementById('fpStep1').style.display = 'none';
    document.getElementById('fpStep2').style.display = 'block';
    showToast('OTP sent! Check your email inbox.', 'success');
  } catch(e) {
    showToast('Connection error. Is the server running?', 'error');
  } finally {
    setBtnLoading('fpSendBtn', false, 'Send Reset Code');
  }
}

async function handleFpVerify() {
  const email = document.getElementById('fpEmailDisplay').textContent;
  const otp   = document.getElementById('fpOtp').value.trim();
  document.getElementById('fpOtpErr').classList.remove('show');
  if (otp.length !== 6) { showToast('Enter the 6-digit OTP.', 'error'); return; }
  setBtnLoading('fpVerifyBtn', true, 'Verify Code');
  try {
    const data = await apiPost('/api/v1/auth/verify-reset-otp', { email, otp });
    if (!data.success) {
      document.getElementById('fpOtpErr').classList.add('show');
      showToast(data.error?.message || 'Invalid OTP.', 'error');
      return;
    }
    fpResetToken = data.data.resetToken;
    document.getElementById('fpStep2').style.display = 'none';
    document.getElementById('fpStep3').style.display = 'block';
    showToast('OTP verified! Now set your new password.', 'success');
  } catch(e) {
    showToast('Connection error.', 'error');
  } finally {
    setBtnLoading('fpVerifyBtn', false, 'Verify Code');
  }
}

async function handleFpReset() {
  const newPwd  = document.getElementById('fpNewPwd').value;
  const newPwd2 = document.getElementById('fpNewPwd2').value;
  document.getElementById('fpPwdErr').classList.remove('show');
  if (newPwd.length < 8) { showToast('Password must be at least 8 characters.', 'error'); return; }
  if (newPwd !== newPwd2) { document.getElementById('fpPwdErr').classList.add('show'); return; }
  if (!fpResetToken) { showToast('Session expired. Please start again.', 'error'); show('forgotPwd', null); return; }
  setBtnLoading('fpResetBtn', true, 'Save New Password');
  try {
    const data = await apiPost('/api/v1/auth/reset-password', { resetToken: fpResetToken, newPassword: newPwd });
    if (!data.success) {
      showToast(data.error?.message || 'Reset failed. Try again.', 'error');
      return;
    }
    showToast('Password reset! Please sign in with your new password 🎉', 'success');
    fpResetToken = null;
    show('signin', null);
  } catch(e) {
    showToast('Connection error.', 'error');
  } finally {
    setBtnLoading('fpResetBtn', false, 'Save New Password');
  }
}

async function handleFpResend() {
  const email = document.getElementById('fpEmailDisplay').textContent;
  try {
    await apiPost('/api/v1/auth/forgot-password', { email });
    showToast('New code sent! Check your inbox.', 'success');
  } catch(e) {
    showToast('Failed to resend. Try again.', 'error');
  }
}

function setBtnLoading(btnId, loading, text) {
  const btn = document.getElementById(btnId);
  if (!btn) return;
  btn.disabled = loading;
  btn.textContent = loading ? '⏳ Please wait...' : text;
}

/* ─── Sign In ─────────────────────────────────────────── */
async function handleSignin() {
  const email = document.getElementById('signinEmail').value.trim();
  const pwd   = document.getElementById('signinPwd').value;
  const lockMsg = document.getElementById('signinLockMsg');
  if (lockMsg) lockMsg.classList.remove('show');
  let ok = true;
  if (!isValidEmail(email)) { showErr('signinEmail','signinEmailErr'); ok = false; }
  if (!pwd) { showErr('signinPwd','signinPwdErr'); ok = false; }
  if (!ok) return;

  setBtnLoading('signinBtn', true, 'Sign In');
  try {
    const data = await apiPost('/api/v1/auth/login', { email, password: pwd });
    if (!data.success) {
      if (data.error?.message?.includes('not verified')) {
        showToast('Email not verified. Sending OTP...', 'warning');
        document.getElementById('otpEmailDisplay').textContent = email;
        await apiPost('/api/v1/auth/otp/send', { email });
        show('otp', null);
      } else {
        showToast(data.error?.message || 'Sign in failed.', 'error');
      }
      return;
    }
    // Backend login returns { accessToken } only
    tokenStore.set(data.data.accessToken);

    // Fetch user profile to get name, email, role, subscription
    const profile = await apiGet('/api/v1/users/me');
    if (profile.success) {
      const user = profile.data;
      setLoggedIn({ name: user.name, email: user.email, role: user.role, subscription: user.subscription });
      showToast('Welcome back, ' + user.name + '! 👋', 'success');
      show('profile', document.getElementById('profileNavLink'));
      loadProfile();
    } else {
      showToast('Signed in but could not load profile.', 'error');
      show('home', null);
    }
  } catch (e) {
    console.error('Sign in error:', e);
    showToast('Connection error. Is the server running?', 'error');
  } finally {
    setBtnLoading('signinBtn', false, 'Sign In');
  }
}
window.handleSignin = handleSignin; // Make global for Vite

/* ─── Sign Up ─────────────────────────────────────────── */
async function handleSignup() {
  const name   = document.getElementById('signupName').value.trim();
  const email  = document.getElementById('signupEmail').value.trim();
  const pwd    = document.getElementById('signupPwd').value;
  const pwd2   = document.getElementById('signupPwd2').value;
  const agreed = document.getElementById('agreeTerms').checked;
  let ok = true;
  if (!name)  { showErr('signupName','signupNameErr'); ok = false; }
  if (!isValidEmail(email)) { showErr('signupEmail','signupEmailErr'); ok = false; }
  if (pwd.length < 8) { showErr('signupPwd','signupPwdErr'); ok = false; }
  if (pwd !== pwd2)  { showErr('signupPwd2','signupPwd2Err'); ok = false; }
  if (!agreed) { 
    const t = document.getElementById('signupTermsErr'); 
    if(t) t.classList.add('show'); 
    ok = false; 
  } else {
    const t = document.getElementById('signupTermsErr'); 
    if(t) t.classList.remove('show');
  }
  if (!ok) return;

  setBtnLoading('signupBtn', true, 'Create Account');
  try {
    // Step 1: Register
    const regData = await apiPost('/api/v1/auth/register', { name, email, password: pwd });
    if (!regData.success) {
      if (regData.error?.code === 'CONFLICT') {
        showErr('signupEmail','signupEmailErr');
        document.getElementById('signupEmailErr').textContent = 'This email is already registered.';
      } else {
        showToast(regData.error?.message || 'Registration failed.', 'error');
      }
      return;
    }

    // Step 2: Send OTP
    showToast('Account created! Check your email for your 6-digit OTP code.', 'success');
    await apiPost('/api/v1/auth/otp/send', { email });
    document.getElementById('otpEmailDisplay').textContent = email;
    show('otp', null);

  } catch(e) {
    console.error('Sign up error:', e);
    showToast('Connection error. Is the server running?', 'error');
  } finally {
    setBtnLoading('signupBtn', false, 'Create Account');
  }
}
window.handleSignup = handleSignup; // Make global for Vite

/* ─── OTP Verification ───────────────────────────────── */
async function handleVerifyOtp() {
  const email = document.getElementById('otpEmailDisplay').textContent;
  const otp = document.getElementById('otpValue').value.trim();
  const err = document.getElementById('otpErr');
  if (err) err.classList.remove('show');

  if (otp.length !== 6) {
    showToast('Please enter the 6-digit code.', 'error');
    return;
  }

  setBtnLoading('verifyOtpBtn', true, 'Verify & Continue');
  try {
    const data = await apiPost('/api/v1/auth/otp/verify', { email, otp });
    if (!data.success) {
      if (err) err.classList.add('show');
      showToast(data.error?.message || 'Verification failed.', 'error');
      return;
    }

    // Success! Logged in
    tokenStore.set(data.data.accessToken);
    const profile = await apiGet('/api/v1/users/me');
    if (profile.success) {
      const user = profile.data;
      setLoggedIn({ name: user.name, email: user.email, role: user.role, subscription: user.subscription });
      showToast('Email verified! Welcome to LinguaStar 🎉', 'success');
      show('profile', document.getElementById('profileNavLink'));
      loadProfile();
    }
  } catch (e) {
    showToast('Connection error.', 'error');
  } finally {
    setBtnLoading('verifyOtpBtn', false, 'Verify & Continue');
  }
}

async function resendOtp() {
  const email = document.getElementById('otpEmailDisplay').textContent;
  showToast('Sending new OTP...', 'success');
  try {
    await apiPost('/api/v1/auth/otp/send', { email });
    showToast('New code sent! Check your email inbox.', 'success');
  } catch (e) {
    showToast('Failed to resend OTP.', 'error');
  }
}

/* ─── Logout ──────────────────────────────────────────── */
async function handleLogout() {
  try { await apiPost('/api/v1/auth/logout', {}); } catch(e) { /* ignore */ }
  tokenStore.clear();
  window.currentUser = null;
  
  const safeSetDisplay = (id, displayValue) => {
    const el = document.getElementById(id);
    if (el) el.style.display = displayValue;
  };

  safeSetDisplay('signinNavBtn', '');
  safeSetDisplay('signupNavBtn', '');
  safeSetDisplay('profileNavLink', 'none');
  safeSetDisplay('adminNavLink', 'none');
  safeSetDisplay('mobSignin', '');
  safeSetDisplay('mobSignup', '');
  safeSetDisplay('mobProfileLink', 'none');
  safeSetDisplay('mobLogout', 'none');

  if (typeof show === 'function') {
    try { show('home', null); } catch(e) { /* ignore */ }
  }
  showToast('You have been signed out.', 'success');
}
window.handleLogout = handleLogout; // Make global for Vite

window.validateSignupEmail = validateSignupEmail;
window.toggleEye = toggleEye;
window.checkStrength = checkStrength;
window.showErr = showErr;
window.clearErr = clearErr;
window.handleForgot = handleForgot;
window.handleFpSend = handleFpSend;
window.handleFpVerify = handleFpVerify;
window.handleFpReset = handleFpReset;
window.handleFpResend = handleFpResend;
window.handleVerifyOtp = handleVerifyOtp;
window.resendOtp = resendOtp;

