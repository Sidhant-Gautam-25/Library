/**
 * Lumina Library Management System
 * Frontend-only application using LocalStorage for persistence.
 */

const LmsApp = (() => {
    // ==========================================
    // 1. STATE & STORAGE MANAGEMENT
    // ==========================================
    
    // Keys for LocalStorage
    const USERS_KEY = 'lms_users';
    const BOOKS_KEY = 'lms_books';
    
    // Hardcoded Admin Credentials
    const ADMIN_CREDS = { username: 'admin', password: 'admin123' };
    
    // Current Application State
    let state = {
        users: [],         // All registered users
        books: [],         // All books in the system
        currentUser: null, // Logged in user (or 'admin')
        userFilter: 'all', // 'all' or 'available'
        bookToBorrow: null // Tracking book ID for borrow modal
    };

    /**
     * Initializes the application.
     * Loads arrays from localStorage or creates dummy data if empty.
     */
    function init() {
        const storedUsers = localStorage.getItem(USERS_KEY);
        const storedBooks = localStorage.getItem(BOOKS_KEY);

        if (storedUsers) {
            state.users = JSON.parse(storedUsers);
        }

        if (storedBooks) {
            state.books = JSON.parse(storedBooks);
        } else {
            // Pre-populate dummy books if none exist
            state.books = [
                { id: 1, title: 'The Great Gatsby', author: 'F. Scott Fitzgerald', isAvailable: true, borrower: null, dueDate: null },
                { id: 2, title: '1984', author: 'George Orwell', isAvailable: true, borrower: null, dueDate: null },
                { id: 3, title: 'To Kill a Mockingbird', author: 'Harper Lee', isAvailable: false, borrower: 'testuser', dueDate: '2026-12-31' },
                { id: 4, title: 'The Catcher in the Rye', author: 'J.D. Salinger', isAvailable: true, borrower: null, dueDate: null },
                { id: 5, title: 'Moby-Dick', author: 'Herman Melville', isAvailable: true, borrower: null, dueDate: null }
            ];
            saveBooks();
        }

        // Dummy user just for testing UI
        if (!storedUsers && state.users.length === 0) {
            state.users.push({ username: 'testuser', password: 'password', borrowedBooks: [3] });
            saveUsers();
        }

        // Setup Event Listeners
        setupEventListeners();

        // Check if an existing session exists (For simplicity, we just start at landing page)
        navigateTo('landing-view');
    }

    function saveBooks() {
        localStorage.setItem(BOOKS_KEY, JSON.stringify(state.books));
    }

    function saveUsers() {
        localStorage.setItem(USERS_KEY, JSON.stringify(state.users));
    }

    // ==========================================
    // 2. UI NAVIGATION & TOGGLING
    // ==========================================
    
    /**
     * Hides all views and shows the target view.
     * @param {string} viewId 
     */
    function navigateTo(viewId) {
        document.querySelectorAll('.view').forEach(view => {
            view.classList.add('hidden');
            view.classList.remove('active');
        });
        const targetView = document.getElementById(viewId);
        if (targetView) {
            targetView.classList.remove('hidden');
            targetView.classList.add('active');
        }
    }

    function switchUserAuthTab(tabName) {
        document.getElementById('user-login-section').classList.add('hidden');
        document.getElementById('user-signup-section').classList.add('hidden');
        document.getElementById('tab-login').classList.remove('active');
        document.getElementById('tab-signup').classList.remove('active');

        if (tabName === 'login') {
            document.getElementById('user-login-section').classList.remove('hidden');
            document.getElementById('tab-login').classList.add('active');
        } else {
            document.getElementById('user-signup-section').classList.remove('hidden');
            document.getElementById('tab-signup').classList.add('active');
        }
    }

    function switchAdminTab(tabName) {
        // Hide all admin tabs
        document.querySelectorAll('.admin-tab').forEach(tab => tab.classList.add('hidden'));
        document.querySelectorAll('#admin-dashboard-view .nav-btn').forEach(btn => btn.classList.remove('active'));

        // Show selected
        document.getElementById(`admin-tab-${tabName}`).classList.remove('hidden');
        document.querySelector(`#admin-dashboard-view .nav-btn[onclick="app.switchAdminTab('${tabName}')"]`).classList.add('active');

        // Update titles and data based on tab
        const pageTitle = document.getElementById('admin-page-title');
        if (tabName === 'dashboard') {
            pageTitle.innerText = 'Dashboard Overview';
            renderAdminDashboardStats();
        } else if (tabName === 'books') {
            pageTitle.innerText = 'Manage Library Books';
            renderAdminBookList();
        } else if (tabName === 'borrowed') {
            pageTitle.innerText = 'Borrowed Books Records';
            renderAdminBorrowedList();
        }
    }

    function switchUserTab(tabName) {
        document.querySelectorAll('.user-tab').forEach(tab => tab.classList.add('hidden'));
        document.querySelectorAll('#user-dashboard-view .nav-btn').forEach(btn => btn.classList.remove('active'));

        document.getElementById(`user-tab-${tabName}`).classList.remove('hidden');
        document.querySelector(`#user-dashboard-view .nav-btn[onclick="app.switchUserTab('${tabName}')"]`).classList.add('active');

        const pageTitle = document.getElementById('user-page-title');
        if (tabName === 'catalog') {
            pageTitle.innerText = 'Library Catalog';
            renderUserCatalog();
        } else if (tabName === 'my-books') {
            pageTitle.innerText = 'My Borrowed Books';
            renderUserMyBooks();
        }
    }

    function closeModal(modalId) {
        document.getElementById(modalId).classList.add('hidden');
    }

    function showToast(message, type = 'success') {
        const toastContainer = document.getElementById('toast-container');
        const toastMsg = document.getElementById('toast-message');
        
        toastMsg.innerText = message;
        toastMsg.className = `toast ${type}`;
        toastContainer.classList.remove('hidden');

        setTimeout(() => {
            toastContainer.classList.add('hidden');
        }, 3000);
    }

    // ==========================================
    // 3. AUTHENTICATION LOGIC
    // ==========================================

    function handleAdminLogin(e) {
        e.preventDefault();
        const user = document.getElementById('admin-username').value;
        const pass = document.getElementById('admin-password').value;

        if (user === ADMIN_CREDS.username && pass === ADMIN_CREDS.password) {
            state.currentUser = 'admin';
            document.getElementById('admin-login-form').reset();
            navigateTo('admin-dashboard-view');
            switchAdminTab('dashboard'); // Init dashboard view
            showToast('Welcome Admin!');
        } else {
            showToast('Invalid admin credentials', 'error');
        }
    }

    function handleUserSignup(e) {
        e.preventDefault();
        const user = document.getElementById('signup-username').value.trim();
        const pass = document.getElementById('signup-password').value;

        if (user === '' || pass.length < 6) {
            showToast('Invalid username or password (min 6 chars).', 'error');
            return;
        }

        const userExists = state.users.some(u => u.username === user);
        if (userExists) {
            showToast('Username already exists.', 'error');
            return;
        }

        // Create new user
        state.users.push({ username: user, password: pass, borrowedBooks: [] });
        saveUsers();
        
        document.getElementById('user-signup-form').reset();
        showToast('Account created successfully! Please sign in.');
        switchUserAuthTab('login');
    }

    function handleUserLogin(e) {
        e.preventDefault();
        const userStr = document.getElementById('login-username').value.trim();
        const pass = document.getElementById('login-password').value;

        const foundUser = state.users.find(u => u.username === userStr && u.password === pass);
        
        if (foundUser) {
            state.currentUser = foundUser;
            document.getElementById('user-login-form').reset();
            document.getElementById('logged-in-username').innerText = foundUser.username;
            navigateTo('user-dashboard-view');
            switchUserTab('catalog'); // Init user dashboard
            updateUserLimitDisplay();
            showToast(`Welcome back, ${foundUser.username}!`);
            checkDeadlines(foundUser);
        } else {
            showToast('Invalid username or password.', 'error');
        }
    }

    function logout() {
        state.currentUser = null;
        navigateTo('landing-view');
        showToast('Logged out successfully.');
    }

    // ==========================================
    // 4. ADMIN FEATURES
    // ==========================================

    function renderAdminDashboardStats() {
        const total = state.books.length;
        const available = state.books.filter(b => b.isAvailable).length;
        const borrowed = total - available;

        document.getElementById('stat-total-books').innerText = total;
        document.getElementById('stat-available-books').innerText = available;
        document.getElementById('stat-borrowed-books').innerText = borrowed;
    }

    function renderAdminBookList() {
        const tbody = document.getElementById('admin-books-tbody');
        const searchQuery = document.getElementById('admin-search-input').value.toLowerCase();
        
        let filteredBooks = state.books;
        if (searchQuery) {
            filteredBooks = state.books.filter(b => 
                b.title.toLowerCase().includes(searchQuery) || 
                b.author.toLowerCase().includes(searchQuery)
            );
        }

        tbody.innerHTML = '';

        filteredBooks.forEach(book => {
            const tr = document.createElement('tr');
            
            const statusClass = book.isAvailable ? 'status-available' : 'status-borrowed';
            const statusText = book.isAvailable ? 'Available' : 'Borrowed';
            
            tr.innerHTML = `
                <td>#${book.id}</td>
                <td><strong>${book.title}</strong></td>
                <td>${book.author}</td>
                <td><span class="status-badge ${statusClass}">${statusText}</span></td>
                <td>
                    <button class="action-btn" onclick="app.editBook(${book.id})">Edit</button>
                    ${book.isAvailable ? `<button class="danger-btn ml-1" onclick="app.deleteBook(${book.id})">Delete</button>` : ''}
                </td>
            `;
            tbody.appendChild(tr);
        });
    }

    function renderAdminBorrowedList() {
        const tbody = document.getElementById('admin-borrowed-tbody');
        const borrowedBooks = state.books.filter(b => !b.isAvailable);

        tbody.innerHTML = '';

        if (borrowedBooks.length === 0) {
            tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; padding: 2rem; color: var(--text-muted);">No books are currently borrowed.</td></tr>`;
            return;
        }

        borrowedBooks.forEach(book => {
            const tr = document.createElement('tr');
            // Check if overdue
            const isOverdue = new Date(book.dueDate) < new Date() ? '<span style="color:var(--danger)"> (Overdue)</span>' : '';
            
            tr.innerHTML = `
                <td><strong>${book.title}</strong></td>
                <td>${book.borrower}</td>
                <td>${book.dueDate} ${isOverdue}</td>
                <td><span class="status-badge status-borrowed">Borrowed</span></td>
            `;
            tbody.appendChild(tr);
        });
    }

    function showAddBookModal() {
        document.getElementById('book-form').reset();
        document.getElementById('book-id').value = ''; // Clear ID indicates new
        document.getElementById('modal-title').innerText = 'Add New Book';
        document.getElementById('book-modal').classList.remove('hidden');
    }

    function editBook(id) {
        const book = state.books.find(b => b.id === id);
        if (!book) return;

        document.getElementById('book-id').value = book.id;
        document.getElementById('book-title').value = book.title;
        document.getElementById('book-author').value = book.author;
        
        document.getElementById('modal-title').innerText = 'Edit Book';
        document.getElementById('book-modal').classList.remove('hidden');
    }

    function handleBookSubmit(e) {
        e.preventDefault();
        const idVal = document.getElementById('book-id').value;
        const title = document.getElementById('book-title').value.trim();
        const author = document.getElementById('book-author').value.trim();

        if (idVal) {
            // Edit mode
            const bookIndex = state.books.findIndex(b => b.id == idVal);
            if (bookIndex !== -1) {
                state.books[bookIndex].title = title;
                state.books[bookIndex].author = author;
                showToast('Book updated successfully.');
            }
        } else {
            // Add mode
            const newId = state.books.length > 0 ? Math.max(...state.books.map(b => b.id)) + 1 : 1;
            state.books.push({
                id: newId,
                title: title,
                author: author,
                isAvailable: true,
                borrower: null,
                dueDate: null
            });
            showToast('New book added successfully.');
        }

        saveBooks();
        closeModal('book-modal');
        renderAdminBookList(); // refresh list
    }

    function deleteBook(id) {
        if(confirm('Are you sure you want to delete this book?')) {
            state.books = state.books.filter(b => b.id !== id);
            saveBooks();
            renderAdminBookList();
            showToast('Book deleted.', 'success');
        }
    }

    // ==========================================
    // 5. USER FEATURES
    // ==========================================

    function setUserFilter(filterType, btnElem) {
        state.userFilter = filterType;
        document.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
        btnElem.classList.add('active');
        renderUserCatalog();
    }

    function renderUserCatalog() {
        const grid = document.getElementById('user-catalog-grid');
        const searchQuery = document.getElementById('user-search-input').value.toLowerCase();
        
        let displayBooks = state.books;

        // Apply Search
        if (searchQuery) {
            displayBooks = displayBooks.filter(b => 
                b.title.toLowerCase().includes(searchQuery) || 
                b.author.toLowerCase().includes(searchQuery)
            );
        }

        // Apply Filter Toggle
        if (state.userFilter === 'available') {
            displayBooks = displayBooks.filter(b => b.isAvailable);
        }

        grid.innerHTML = '';

        if (displayBooks.length === 0) {
            grid.innerHTML = `<p style="grid-column: 1/-1; text-align: center; color: var(--text-muted); margin-top: 2rem;">No books found matching criteria.</p>`;
            return;
        }

        displayBooks.forEach(book => {
            const card = document.createElement('div');
            card.className = 'book-card';
            
            const statusClass = book.isAvailable ? 'status-available' : 'status-borrowed';
            const statusText = book.isAvailable ? 'Available' : 'Currently Borrowed';

            const actionBtn = book.isAvailable 
                ? `<button class="primary-btn" onclick="app.openBorrowModal(${book.id})">Borrow Book</button>`
                : `<button class="secondary-btn" disabled>Already Issued</button>`;

            card.innerHTML = `
                <div>
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom: 0.5rem;">
                        <span class="status-badge ${statusClass}">${statusText}</span>
                    </div>
                    <div class="book-info">
                        <h3>${book.title}</h3>
                        <p>By ${book.author}</p>
                    </div>
                </div>
                <div class="book-actions">
                    ${actionBtn}
                </div>
            `;
            grid.appendChild(card);
        });
    }

    function updateUserLimitDisplay() {
        if (!state.currentUser || state.currentUser === 'admin') return;

        // Refresh user from state to make sure tracking is accurate
        const user = state.users.find(u => u.username === state.currentUser.username);
        const count = user.borrowedBooks.length;
        const max = 3;

        document.getElementById('user-borrow-count').innerText = count;
        document.getElementById('user-limit-display').innerText = `${count}/${max}`;
        
        const percent = (count / max) * 100;
        document.getElementById('limit-progress-bar').style.width = `${percent}%`;
    }

    function openBorrowModal(bookId) {
        const user = state.users.find(u => u.username === state.currentUser.username);
        if (user.borrowedBooks.length >= 3) {
            showToast('You have reached the maximum limit of 3 borrowed books. Return one first.', 'error');
            return;
        }

        const book = state.books.find(b => b.id === bookId);
        if (!book) return;

        state.bookToBorrow = bookId;
        document.getElementById('borrow-book-title').innerText = book.title;
        document.getElementById('borrow-book-author').innerText = `By ${book.author}`;
        
        // Set min date for datepicker to today
        const today = new Date().toISOString().split('T')[0];
        const dateInput = document.getElementById('borrow-date');
        dateInput.min = today;
        dateInput.value = '';

        document.getElementById('borrow-modal').classList.remove('hidden');
    }

    function confirmBorrow() {
        const dateVal = document.getElementById('borrow-date').value;
        if (!dateVal) {
            showToast('Please select a due date.', 'error');
            return;
        }

        const bookId = state.bookToBorrow;
        const bookIndex = state.books.findIndex(b => b.id === bookId);
        const userIndex = state.users.findIndex(u => u.username === state.currentUser.username);

        if (bookIndex !== -1 && userIndex !== -1) {
            // Update Book
            state.books[bookIndex].isAvailable = false;
            state.books[bookIndex].borrower = state.currentUser.username;
            state.books[bookIndex].dueDate = dateVal;

            // Update User
            state.users[userIndex].borrowedBooks.push(bookId);

            saveBooks();
            saveUsers();

            showToast(`You have successfully borrowed "${state.books[bookIndex].title}"`);
            closeModal('borrow-modal');
            renderUserCatalog();
            updateUserLimitDisplay();
        }
    }

    function renderUserMyBooks() {
        const grid = document.getElementById('user-mybooks-grid');
        const user = state.users.find(u => u.username === state.currentUser.username);
        
        grid.innerHTML = '';

        if (user.borrowedBooks.length === 0) {
            grid.innerHTML = `<p style="grid-column: 1/-1; text-align: center; color: var(--text-muted); margin-top: 2rem;">You haven't borrowed any books yet.</p>`;
            return;
        }

        user.borrowedBooks.forEach(bookId => {
            const book = state.books.find(b => b.id === bookId);
            if (!book) return;

            const card = document.createElement('div');
            card.className = 'book-card';
            
            // Deadline logic
            const today = new Date();
            today.setHours(0,0,0,0);
            const dueDate = new Date(book.dueDate);
            dueDate.setHours(0,0,0,0);
            
            const diffTime = dueDate - today;
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            
            let deadlineHtml = '';
            if (diffDays < 0) {
                deadlineHtml = `<span style="color:var(--danger); font-size:0.875rem; font-weight:600;">Overdue!</span>`;
            } else if (diffDays <= 3) {
                deadlineHtml = `<span style="color:var(--warning); font-size:0.875rem; font-weight:600;">Due in ${diffDays} day(s)!</span>`;
            } else {
                deadlineHtml = `<span style="color:var(--text-muted); font-size:0.875rem;">Due on: ${book.dueDate}</span>`;
            }

            card.innerHTML = `
                <div>
                    <div class="book-info mt-1">
                        <h3>${book.title}</h3>
                        <p>By ${book.author}</p>
                    </div>
                    <div style="background:var(--secondary-color); padding:0.75rem; border-radius:8px; margin-bottom:1rem;">
                        ${deadlineHtml}
                    </div>
                </div>
                <div class="book-actions">
                    <button class="primary-btn" onclick="app.returnBook(${book.id})">Return Book</button>
                </div>
            `;
            grid.appendChild(card);
        });
    }

    function returnBook(bookId) {
        const bookIndex = state.books.findIndex(b => b.id === bookId);
        const userIndex = state.users.findIndex(u => u.username === state.currentUser.username);

        if (bookIndex !== -1 && userIndex !== -1) {
            // Update Book back to available
            const bookTitle = state.books[bookIndex].title;
            state.books[bookIndex].isAvailable = true;
            state.books[bookIndex].borrower = null;
            state.books[bookIndex].dueDate = null;

            // Remove from user's borrowed list
            state.users[userIndex].borrowedBooks = state.users[userIndex].borrowedBooks.filter(id => id !== bookId);

            saveBooks();
            saveUsers();

            showToast(`You returned "${bookTitle}". Thank you!`);
            renderUserMyBooks();
            updateUserLimitDisplay();
        }
    }

    function checkDeadlines(user) {
        // Notification logic for user on login
        if (!user || user.borrowedBooks.length === 0) return;
        
        let nearDeadline = false;
        const today = new Date();
        today.setHours(0,0,0,0);

        user.borrowedBooks.forEach(bookId => {
            const book = state.books.find(b => b.id === bookId);
            if (book && book.dueDate) {
                const dueDate = new Date(book.dueDate);
                dueDate.setHours(0,0,0,0);
                const diffTime = dueDate - today;
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                if (diffDays <= 3 && diffDays > 0) {
                    nearDeadline = true;
                }
            }
        });

        if (nearDeadline) {
            setTimeout(() => {
                showToast('Notice: You have books due very soon! Please check your My Books tab.', 'error');
            }, 1000);
        }
    }

    // ==========================================
    // 6. EVENT BINDING
    // ==========================================
    function setupEventListeners() {
        document.getElementById('admin-login-form').addEventListener('submit', handleAdminLogin);
        document.getElementById('user-signup-form').addEventListener('submit', handleUserSignup);
        document.getElementById('user-login-form').addEventListener('submit', handleUserLogin);
        document.getElementById('book-form').addEventListener('submit', handleBookSubmit);
    }

    // Expose Public API
    return {
        init,
        navigateTo,
        switchUserAuthTab,
        switchAdminTab,
        switchUserTab,
        logout,
        showAddBookModal,
        closeModal,
        editBook,
        deleteBook,
        renderAdminBookList,
        setUserFilter,
        renderUserCatalog,
        openBorrowModal,
        confirmBorrow,
        returnBook
    };
})();

// Bootstrap App
document.addEventListener('DOMContentLoaded', () => {
    LmsApp.init();
});

// Since we use inline handlers in HTML like onclick="app.navigateTo()", 
// we must assign the instance to window.app
window.app = LmsApp;
