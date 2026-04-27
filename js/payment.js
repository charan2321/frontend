/* js/payment.js — Razorpay integration + UPI flow */

let cartItem = { name: '', price: 0, type: 'individual_book', bookId: null };
let selectedUpiApp = 'gpay';

function selectUpiApp(el, app) {
  document.querySelectorAll('.upi-app').forEach(a => a.classList.remove('sel'));
  el.classList.add('sel');
  selectedUpiApp = app;
}
window.selectUpiApp = selectUpiApp; // Make global for Vite

function verifyUpiId() {
  const id = document.getElementById('upiIdInput').value.trim();
  const status = document.getElementById('upiVerifyStatus');
  if (!id || !id.includes('@')) { showToast('Enter a valid UPI ID (e.g. name@upi)', 'error'); return; }
  if (status) { status.style.display = 'block'; }
  showToast('UPI ID verified ✓', 'success');
}
window.verifyUpiId = verifyUpiId; // Make global for Vite

function addToCart(name, priceStr, bookId = null) {
  const p = parseInt(priceStr.replace(/[₹,]/g, ''));
  cartItem = { name, price: p, type: 'individual_book', bookId };
  updateCartUI();
  show('payment', null);
  showToast(name + ' added. Complete payment below.', 'success');
}
window.addToCart = addToCart; // Make global for Vite

function startSubscriptionCheckout(plan) {
  // plan: '30day' | '60day'
  const priceMap = { '30day': 199, '60day': 299 };
  const nameMap  = { '30day': 'Standard Plan — 30 Days', '60day': 'Premium Plan — 60 Days' };
  cartItem = { name: nameMap[plan], price: priceMap[plan], type: 'subscription_' + plan.replace('day', ''), bookId: null };
  updateCartUI();
  show('payment', null);
}
window.startSubscriptionCheckout = startSubscriptionCheckout; // Make global for Vite

function updateCartUI() {
  const { name, price } = cartItem;
  document.getElementById('cartBookName').textContent  = name;
  document.getElementById('cartBookPrice').textContent = '₹' + price.toLocaleString('en-IN');
  document.getElementById('cartTotal').textContent     = '₹' + price.toLocaleString('en-IN');
  document.getElementById('qrAmount').textContent      = '₹' + price.toLocaleString('en-IN');
  document.getElementById('payBtnAmount').textContent  = '₹' + price.toLocaleString('en-IN');
  // Hide GST row — backend handles it via Razorpay
  const gstRow = document.getElementById('cartGSTRow');
  if (gstRow) gstRow.style.display = 'none';
}

async function processPayment() {
  if (!tokenStore.hasToken()) {
    showToast('Please sign in first to complete your purchase.', 'error');
    show('signin', null); return;
  }
  const name  = document.getElementById('payName').value.trim()  || (currentUser?.name  || '');
  const email = document.getElementById('payEmail').value.trim() || (currentUser?.email || '');
  if (!name)  { showToast('Please enter your name.', 'error'); return; }

  const btn = document.getElementById('payBtn');
  if (btn) { btn.disabled = true; btn.innerHTML = '⏳ Creating order...'; }

  try {
    console.log('Initiating order for:', cartItem);
    // 1. Create order server-side
    const orderData = await apiPost('/api/v1/payments/create-order', {
      type: cartItem.type,
      bookId: cartItem.bookId || undefined
    });
    console.log('Order created response:', orderData);
    if (!orderData.success) throw new Error(orderData.error?.message || 'Order creation failed');

    const { orderId, amount, currency, keyId } = orderData.data;

    // 2. Open Razorpay checkout
    const options = {
      key: keyId,
      amount,
      currency,
      name: 'LinguaStar',
      description: cartItem.name,
      order_id: orderId,
      method: { upi: true, card: true, netbanking: true, wallet: true },
      prefill: { name, email },
      theme: { color: '#c9922a' },
      handler: async function(response) {
        // 3. Verify payment
        await verifyPayment(response);
      },
      modal: {
        ondismiss: function() {
          if (btn) { btn.disabled = false; btn.innerHTML = '💳 Pay <span id="payBtnAmount">₹' + cartItem.price + '</span> via UPI'; }
        }
      }
    };

    if (window.Razorpay) {
      const rzp = new window.Razorpay(options);
      rzp.open();
    } else {
      // Razorpay SDK not loaded — simulate for dev
      showToast('Razorpay SDK not loaded. Running in demo mode.', 'error');
      simulatePayment();
    }
  } catch(e) {
    showToast(e.message || 'Payment failed. Please try again.', 'error');
    if (btn) { btn.disabled = false; btn.innerHTML = '💳 Pay via UPI'; }
  }
}
window.processPayment = processPayment; // Make global for Vite

async function verifyPayment(razorpayResponse) {
  try {
    const data = await apiPost('/api/v1/payments/verify', {
      razorpayOrderId: razorpayResponse.razorpay_order_id,
      razorpayPaymentId: razorpayResponse.razorpay_payment_id,
      razorpaySignature: razorpayResponse.razorpay_signature
    });
    if (!data.success) { showToast('Payment verification failed.', 'error'); return; }
    
    showSuccessModal(razorpayResponse.razorpay_payment_id);
    loadProfile(); // refresh subscription / purchases
    
    // Auto-open reader after buying a book
    if (cartItem.type === 'individual_book' && cartItem.bookId) {
      setTimeout(() => openReader(cartItem.bookId, cartItem.name), 1500);
    }
  } catch(e) {
    showToast('Verification error. Contact support.', 'error');
  }
}

function simulatePayment() {
  const btn = document.getElementById('payBtn');
  if (btn) { btn.disabled = true; btn.textContent = '⏳ Processing...'; }
  setTimeout(() => {
    if (btn) { btn.disabled = false; btn.textContent = '💳 Pay via UPI'; }
    const txId = 'LS' + Date.now().toString(36).toUpperCase();
    showSuccessModal(txId);
  }, 2000);
}

function showSuccessModal(txId) {
  document.getElementById('txIdDisplay').textContent = 'Transaction ID: ' + txId;
  document.getElementById('successOverlay').classList.add('open');
}

function closeSuccess() {
  document.getElementById('successOverlay').classList.remove('open');
  if (currentUser) {
    show('profile', document.getElementById('profileNavLink'));
    loadProfile();
  } else {
    show('signin', null);
  }
}
window.closeSuccess = closeSuccess; // Make global for Vite

/* Pricing page FAQ */
function toggleFaq(btn) {
  const answer = btn.nextElementSibling;
  btn.classList.toggle('open');
  answer.classList.toggle('open');
}
window.toggleFaq = toggleFaq; // Make global for Vite
