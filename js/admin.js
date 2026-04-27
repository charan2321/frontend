/* frontend/pages/admin/admin.js */

let users = [];
let books = [];
let stats = { totalUsers: 0, totalBooks: 0, activeSubs: 0, totalRevenue: 0 };
let currentEditBookId = null;

// Initialize
window.addEventListener('DOMContentLoaded', async () => {
  // Instead of checking memory, we try to fetch profile. 
  // api.js will automatically try /refresh if memory is empty but cookie exists.
  try {
    const res = await apiGet('/api/v1/users/me');
    if (!res.success || res.data.role !== 'admin') {
      alert('Access Denied: Admin role required.');
      window.location.href = '../../index.html';
      return;
    }
    
    await loadStats();
    await loadBooks();
    await loadUsers();
  } catch (err) {
    alert('Please sign in as admin first.');
    window.location.href = '../../index.html';
  }
});

async function loadStats() {
  try {
    const data = await apiGet('/api/v1/admin/stats');
    if (data.success) {
      stats = data.data;
      updateStatsUI();
    }
  } catch (err) {
    console.error('Failed to load stats', err);
  }
}

function updateStatsUI() {
  document.getElementById('statUsers').textContent = stats.totalUsers;
  document.getElementById('statBooks').textContent = stats.totalBooks;
  document.getElementById('statSubs').textContent = stats.activeSubs;
  document.getElementById('statRevenue').textContent = '₹' + stats.totalRevenue.toLocaleString('en-IN');
}

async function loadBooks() {
  const list = document.getElementById('booksList');
  if (!list) return;
  
  try {
    const data = await apiGet('/api/v1/admin/books');
    if (!data.success) return;
    books = data.data;
    
    list.innerHTML = books.map(b => `
      <tr>
        <td><strong>${b.title}</strong></td>
        <td>${b.language}</td>
        <td><span class="badge active">${b.isPublished ? 'Live' : 'Draft'}</span></td>
        <td>₹${(b.priceIndividual / 100).toFixed(2)}</td>
        <td>
          <button class="btn-action" onclick="editBook('${b._id}')">Edit</button>
          <button class="btn-action btn-delete" onclick="deleteBook('${b._id}')">Delete</button>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    console.error('Failed to load books', err);
  }
}

async function loadUsers() {
  const list = document.getElementById('usersList');
  if (!list) return;
  
  try {
    const data = await apiGet('/api/v1/admin/users');
    if (!data.success) return;
    users = data.data;
    
    list.innerHTML = users.map(u => `
      <tr>
        <td style="font-family:monospace;font-size:0.8rem;color:#888">${u._id.slice(-6)}</td>
        <td>${u.name}</td>
        <td>${u.email}</td>
        <td>${u.subscription?.plan || 'Free'}</td>
        <td><span class="badge ${u.subscription?.isActive ? 'active' : 'inactive'}">${u.subscription?.isActive ? 'Subscribed' : 'Free'}</span></td>
        <td>
          <button class="btn-action" onclick="viewUser('${u._id}')">Full Report</button>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    console.error('Failed to load users', err);
  }
}

// Section Toggling
function showSection(sectionId, el) {
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  
  document.getElementById(sectionId + 'Section').classList.add('active');
  el.classList.add('active');
  document.getElementById('sectionTitle').textContent = sectionId.charAt(0).toUpperCase() + sectionId.slice(1);
}

// Modals
function openModal(id) {
  document.getElementById(id).classList.add('open');
}
function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

// Book Handling
async function handleBookSubmit(e) {
  e.preventDefault();
  const btn = e.submitter;
  const originalText = btn.textContent;
  btn.disabled = true;
  btn.textContent = '⏳ Uploading...';

  const formData = new FormData();
  formData.append('title', document.getElementById('bookTitle').value);
  formData.append('language', document.getElementById('bookLanguage').value);
  formData.append('level', document.getElementById('bookLevel').value);
  formData.append('priceIndividual', parseInt(document.getElementById('bookPrice').value) * 100);
  
  const pdfFile = document.getElementById('bookPdf').files[0];
  const coverFile = document.getElementById('bookCover').files[0];
  
  if (pdfFile) formData.append('pdf', pdfFile);
  if (coverFile) formData.append('cover', coverFile);
  
  const isEdit = !!currentEditBookId;
  const url = isEdit ? `/api/v1/admin/books/${currentEditBookId}` : '/api/v1/admin/books';
  const method = isEdit ? 'PATCH' : 'POST';

  try {
    const res = await apiFetch(url, {
      method: method,
      body: formData
    });
    const data = await res.json();
    if (data.success) {
      alert(`Book ${isEdit ? 'updated' : 'uploaded'} successfully!`);
      closeModal('bookModal');
      document.getElementById('bookForm').reset();
      currentEditBookId = null;
      loadBooks();
      loadStats();
    } else {
      alert('Error: ' + (data.error?.message || `Failed to ${isEdit ? 'update' : 'add'} book`));
    }
  } catch (err) {
    alert('Failed to connect to server or file too large.');
  } finally {
    btn.disabled = false;
    btn.textContent = originalText;
  }
}

async function deleteBook(id) {
  if (!confirm('Are you sure you want to unpublish this book?')) return;
  try {
    const res = await apiFetch(`/api/v1/admin/books/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.success) {
      loadBooks();
    } else {
      alert('Error: ' + data.error?.message);
    }
  } catch (err) {
    alert('Failed to connect to server.');
  }
}

async function editBook(id) {
  const book = books.find(b => b._id === id);
  if (!book) return;
  
  currentEditBookId = id;
  document.getElementById('bookTitle').value = book.title;
  document.getElementById('bookLanguage').value = book.language;
  document.getElementById('bookLevel').value = book.level || 'Beginner';
  document.getElementById('bookPrice').value = book.priceIndividual / 100;
  
  openModal('bookModal');
}

// Ensure currentEditBookId is cleared when opening the modal for a NEW book
// Wait, the "Add New Book" button doesn't have an ID, it just calls openModal('bookModal') from HTML.
// Let's hook into the global openModal function to clear it if it's the book modal.
const originalOpenModal = openModal;
openModal = function(id) {
  if (id === 'bookModal' && !currentEditBookId) {
    document.getElementById('bookForm').reset();
  }
  originalOpenModal(id);
}
// Clear currentEditBookId when closing modal
const originalCloseModal = closeModal;
closeModal = function(id) {
  if (id === 'bookModal') {
    currentEditBookId = null;
    document.getElementById('bookForm').reset();
  }
  originalCloseModal(id);
}

function viewUser(id) {
  const user = users.find(u => u._id === id);
  if (!user) return;

  let daysLeft = 'No active sub';
  if (user.subscription?.isActive && user.subscription.endDate) {
    const diff = new Date(user.subscription.endDate) - Date.now();
    daysLeft = Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24))) + ' days';
  }

  const learnedCount = user.dailyActivity?.length || 0;
  const purchasedCount = user.purchasedBooks?.length || 0;

  const details = `
    👤 Name: ${user.name}
    📧 Email: ${user.email}
    🆔 ID: ${user._id}
    📅 Joined: ${new Date(user.createdAt).toLocaleDateString()}
    ---------------------------------
    ⭐ Status: ${user.subscription?.isActive ? 'Active Member' : 'Free User'}
    ⏳ Plan Expiry: ${daysLeft}
    📚 Purchased Books: ${purchasedCount}
    🔥 Activity (Days Learned): ${learnedCount}
  `;
  alert(details);
}

// Event Listeners added to remove inline JS
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-admin-section]').forEach(el => {
    el.addEventListener('click', function(e) {
      if (typeof showSection === 'function') showSection(this.getAttribute('data-admin-section'), this);
    });
  });

  document.querySelectorAll('[data-open-modal]').forEach(el => {
    el.addEventListener('click', function(e) {
      if (typeof openModal === 'function') openModal(this.getAttribute('data-open-modal'));
    });
  });

  document.querySelectorAll('[data-close-modal]').forEach(el => {
    el.addEventListener('click', function(e) {
      if (typeof closeModal === 'function') closeModal(this.getAttribute('data-close-modal'));
    });
  });

  const adminBookForm = document.getElementById('adminBookForm');
  if (adminBookForm) {
    adminBookForm.addEventListener('submit', (e) => {
      if (typeof handleBookSubmit === 'function') handleBookSubmit(e);
    });
  }
});
