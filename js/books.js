/* js/books.js */

let books = [];

async function renderBooks(filter = 'All') {
    const grid = document.getElementById('booksGrid');
    if (!grid) return;

    // Show shimmer loading state
    grid.innerHTML = '<div class="shimmer" style="grid-column: 1/-1; height: 300px; border-radius: 12px;"></div>';

    try {
        const res = await apiGet('/api/v1/books');
        if (res.success) {
            const apiBooks = res.data.map(b => ({
                id: b._id,
                title: b.title,
                author: "LinguaStar Author",
                language: b.language,
                level: b.level || "Beginner",
                price: b.priceIndividual / 100,
                stars: 5,
                color1: "#2c4a2c",
                color2: "#c9922a"
            }));
            
            // Only use hardcoded if database is truly empty
            if (apiBooks.length > 0) {
                books = apiBooks;
            } else {
                books = getHardcodedBooks();
            }
        } else {
            books = getHardcodedBooks();
        }
    } catch(e) {
        console.error('Fetch error:', e);
        books = getHardcodedBooks();
    }

    grid.innerHTML = '';


    const filteredBooks = filter === 'All' 
        ? books 
        : books.filter(b => b.language === filter || b.level === filter);

    filteredBooks.forEach(book => {
        const isRealBook = typeof book.id === 'string' && book.id.length > 10;
        const bookEl = document.createElement('div');
        bookEl.className = 'book-item';
        bookEl.innerHTML = `
            <div class="pdf-preview-wrap" oncontextmenu="return false">
                <canvas id="pdf-canvas-${book.id}" style="width:100%; height:190px; object-fit:cover; filter:blur(6px) brightness(0.7); transform:scale(1.05); pointer-events:none"></canvas>
                <div class="pdf-lock">
                    <div class="lock-icon">🔒</div>
                    <span>PDF Preview</span>
                    <button class="preview-btn" onclick="openPdfModal('${book.title.replace(/'/g, "\\'")}', '₹${book.price}')">Preview</button>
                </div>
            </div>
            <div class="book-info">
                <div class="book-lang">${book.language} · ${book.level}</div>
                <h3>${book.title}</h3>
                <div class="author">${book.author}</div>
                <div class="book-stars">${'★'.repeat(book.stars)}${'☆'.repeat(5-book.stars)}</div>
                <div class="book-price">
                    <span class="price">₹${book.price}</span>
                    <button class="add-btn" 
                        ${!isRealBook ? 'style="opacity:0.5; cursor:not-allowed" title="Demo book - Purchase disabled"' : ''}
                        onclick="${isRealBook ? `addToCart('${book.title.replace(/'/g, "\\'")}', '₹${book.price}', '${book.id}')` : `showToast('This is a demo book. Only uploaded books can be purchased.', 'info')`}">
                        ${isRealBook ? 'Buy' : 'Demo'}
                    </button>
                </div>
            </div>
        `;
        grid.appendChild(bookEl);
        drawFakePdfPage(`pdf-canvas-${book.id}`, book.color1, book.color2, book.title, book.language);
    });
}
window.renderBooks = renderBooks; // Make global for Vite

function filterActive(btn) {
    document.querySelectorAll('#booksFilterBar .filter-btn').forEach(b => b.classList.remove('on'));
    btn.classList.add('on');
    renderBooks(btn.textContent);
}
window.filterActive = filterActive; // Make global for Vite

function drawFakePdfPage(canvasId, color1, color2, title, lang) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width = 220; canvas.height = 190;
    const grad = ctx.createLinearGradient(0,0,220,190);
    grad.addColorStop(0, color1);
    grad.addColorStop(1, color2);
    ctx.fillStyle = grad;
    ctx.fillRect(0,0,220,190);
    
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    for (let i=0; i<8; i++) {
        ctx.fillRect(20, 30+i*18, 180-Math.random()*40, 8);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = 'bold 14px serif';
    ctx.fillText(title, 16, 22);
    ctx.font = '10px sans-serif';
    ctx.fillText(lang, 16, 36);
}

function openPdfModal(bookTitle, price) {
    document.getElementById('pdfModalTitle').textContent = bookTitle + ' — Preview';
    document.getElementById('pdfModalPrice').textContent = price;
    
    const book = books.find(b => b.title === bookTitle);
    if (book) {
        const mc = document.getElementById('pdfModalCanvas');
        mc.width = 600; mc.height = 320;
        const ctx = mc.getContext('2d');
        const grad = ctx.createLinearGradient(0,0,600,320);
        grad.addColorStop(0, book.color1); 
        grad.addColorStop(1, book.color2);
        ctx.fillStyle = grad; ctx.fillRect(0,0,600,320);
        ctx.fillStyle='rgba(255,255,255,0.2)';
        for(let i=0;i<14;i++) ctx.fillRect(30,20+i*20,540-Math.random()*100,10);
        ctx.fillStyle='rgba(255,255,255,0.5)'; ctx.font='bold 22px serif';
        ctx.fillText(bookTitle, 30, 36);
    }
    
    document.getElementById('pdfModal').classList.add('open');
}
window.openPdfModal = openPdfModal; // Make global for Vite

function closePdfModal() {
    document.getElementById('pdfModal').classList.remove('open');
}
window.closePdfModal = closePdfModal; // Make global for Vite



function getHardcodedBooks() {
    return [
        { id: 1, title: "हिंदी सीखें (Hindi Beginner)", author: "Rahul Sharma", language: "Hindi", level: "Beginner", price: 59, stars: 5, color1: "#2c4a2c", color2: "#5a7a5c" },
        { id: 2, title: "தமிழ் பேசலாம் (Tamil Guide)", author: "Lakshmi Iyer", language: "Tamil", level: "Beginner", price: 59, stars: 4, color1: "#1a3050", color2: "#2a6080" },
        { id: 3, title: "मराठी वाचन (Marathi Advanced)", author: "Sanjay Patil", language: "Marathi", level: "Advanced", price: 59, stars: 5, color1: "#7a3020", color2: "#b84c1a" }
    ];
}

// Initial render
window.addEventListener('DOMContentLoaded', () => {
    renderBooks();
});

