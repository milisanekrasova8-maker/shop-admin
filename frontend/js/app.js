let csrfToken = '';
let products = [];
let categories = [];
let editingId = null;
let editingType = null;

const $ = (id) => document.getElementById(id);

async function getCsrfToken() {
    const response = await fetch('/api/auth/csrf', {
        credentials: 'include'
    });

    const data = await response.json();
    csrfToken = data.csrfToken;
}

async function api(url, options = {}) {
    const headers = {
        ...(options.headers || {})
    };

    if (options.body && !(options.body instanceof FormData)) {
        headers['Content-Type'] = 'application/json';
    }

    if (!['GET', 'HEAD'].includes((options.method || 'GET').toUpperCase())) {
        headers['X-CSRF-Token'] = csrfToken;
    }

    const response = await fetch(url, {
        ...options,
        headers,
        credentials: 'include'
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || 'Ошибка запроса');
    }

    return data;
}

function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    })[char]);
}

function showToast(message) {
    $('toast').textContent = message;
    $('toast').classList.remove('hidden');

    setTimeout(() => {
        $('toast').classList.add('hidden');
    }, 3000);
}

// ВХОД

$('loginForm').addEventListener('submit', async (event) => {
    event.preventDefault();

    $('loginError').textContent = '';

    try {
        await getCsrfToken();

        const data = await api('/api/auth/login', {
            method: 'POST',
            body: JSON.stringify({
                username: $('username').value.trim(),
                password: $('password').value
            })
        });

        csrfToken = data.csrfToken;

        $('adminName').textContent = data.user.username;

        $('loginScreen').classList.add('hidden');
        $('adminScreen').classList.remove('hidden');

        await loadDashboard();

    } catch (error) {
        $('loginError').textContent = error.message;
    }
});

// ВЫХОД

$('logoutBtn').addEventListener('click', async () => {
    try {
        await api('/api/auth/logout', {
            method: 'POST'
        });

        csrfToken = '';

        $('adminScreen').classList.add('hidden');
        $('loginScreen').classList.remove('hidden');
        $('password').value = '';

        showToast('Вы вышли из аккаунта');
    } catch (error) {
        showToast(error.message);
    }
});

// НАВИГАЦИЯ

function showPage(page) {
    const pages = ['dashboard', 'products', 'categories'];

    if (!pages.includes(page)) return;

    pages.forEach(name => {
        $(name + 'Page').classList.toggle('hidden', name !== page);
    });

    document.querySelectorAll('[data-page]').forEach(button => {
        button.classList.toggle(
            'active',
            button.dataset.page === page
        );
    });

    const titles = {
        dashboard: 'Главная',
        products: 'Товары',
        categories: 'Категории'
    };

    $('pageTitle').textContent = titles[page];
}

document.querySelectorAll('[data-page]').forEach(button => {
    button.addEventListener('click', () => {
        showPage(button.dataset.page);
    });
});

// ЗАГРУЗКА ДАННЫХ

async function loadCategories() {
    categories = await api('/api/categories');

    renderCategories();
    renderCategoryFilter();
}

async function loadProducts() {
    const params = new URLSearchParams();

    const search = $('productSearch').value.trim();
    const category = $('categoryFilter').value;
    const priceFrom = $('priceFrom').value;
    const priceTo = $('priceTo').value;

    if (search) params.set('search', search);
    if (category) params.set('category', category);
    if (priceFrom) params.set('price_from', priceFrom);
    if (priceTo) params.set('price_to', priceTo);

    products = await api('/api/products?' + params.toString());

    renderProducts();
}

async function loadDashboard() {
    try {
        await Promise.all([
            loadCategories(),
            loadProducts()
        ]);

        $('totalProducts').textContent = products.length;
        $('totalCategories').textContent = categories.length;

        $('currentDate').textContent =
            new Date().toLocaleDateString('ru-RU', {
                day: 'numeric',
                month: 'long',
                year: 'numeric'
            });

        renderRecentProducts();
    } catch (error) {
        showToast(error.message);
    }
}

// ТАБЛИЦА ТОВАРОВ

function renderProducts() {
    const table = $('productsTable');

    table.innerHTML = products.map(product => `
        <tr>
            <td>
                <div class="product-cell">
                    <img
                        class="product-thumb"
                        src="${escapeHTML(product.image_path || '')}"
                        alt=""
                        onerror="this.style.visibility='hidden'"
                    >
                    <span>${escapeHTML(product.name)}</span>
                </div>
            </td>
            <td>${escapeHTML(product.category_name || 'Без категории')}</td>
            <td>${Number(product.price).toLocaleString('ru-RU')} ₸</td>
            <td>
                <button class="action-btn"
                    data-action="edit-product"
                    data-id="${product.id}">Изменить</button>

                <button class="action-btn delete-btn"
                    data-action="delete-product"
                    data-id="${product.id}">Удалить</button>
            </td>
        </tr>
    `).join('');

    $('productsEmpty').classList.toggle(
        'hidden',
        products.length !== 0
    );
}

// КАТЕГОРИИ

function renderCategories() {
    $('categoriesGrid').innerHTML = categories.map(category => `
        <div class="category-card">
            ${category.image_path ? `
                <img src="${escapeHTML(category.image_path)}"
                     alt="${escapeHTML(category.name)}">
            ` : ''}

            <h3>${escapeHTML(category.name)}</h3>

            <button class="action-btn"
                data-action="edit-category"
                data-id="${category.id}">Изменить</button>

            <button class="action-btn delete-btn"
                data-action="delete-category"
                data-id="${category.id}">Удалить</button>
        </div>
    `).join('');

    $('categoriesEmpty').classList.toggle(
        'hidden',
        categories.length !== 0
    );
}

function renderCategoryFilter() {
    $('categoryFilter').innerHTML = `
        <option value="">Все категории</option>
        ${categories.map(category => `
            <option value="${category.id}">
                ${escapeHTML(category.name)}
            </option>
        `).join('')}
    `;
}

function renderRecentProducts() {
    $('recentProducts').innerHTML = products.slice(0, 5).map(product => `
        <div class="recent-item">
            <img
                src="${escapeHTML(product.image_path || '')}"
                alt=""
                onerror="this.style.visibility='hidden'"
            >
            <div>
                <strong>${escapeHTML(product.name)}</strong>
                <small>${Number(product.price).toLocaleString('ru-RU')} ₸</small>
            </div>
        </div>
    `).join('') || '<p class="empty-message">Товаров пока нет.</p>';
}

// МОДАЛЬНОЕ ОКНО

function openModal(type, item = null) {
    editingType = type;
    editingId = item ? item.id : null;

    $('formError').textContent = '';

    $('modalTitle').textContent =
        (item ? 'Изменить ' : 'Добавить ') +
        (type === 'product' ? 'товар' : 'категорию');

    if (type === 'category') {
        $('formFields').innerHTML = `
            <label>Название категории</label>
            <input name="name" required maxlength="150"
                placeholder="Например, Электроника">

            <label>Изображение</label>
            <input name="image" type="file"
                accept="image/jpeg,image/png,image/webp">
        `;
    } else {
        $('formFields').innerHTML = `
            <label>Название товара</label>
            <input name="name" required maxlength="200"
                placeholder="Название товара">

            <label>Описание</label>
            <textarea name="description" rows="3"
                placeholder="Описание товара"></textarea>

            <label>Цена (₸)</label>
            <input name="price" type="number" min="0.01"
                step="0.01" required placeholder="Цена">

            <label>Категория</label>
            <select name="category_id">
                <option value="">Без категории</option>
                ${categories.map(category => `
                    <option value="${category.id}">
                        ${escapeHTML(category.name)}
                    </option>
                `).join('')}
            </select>

            <label>Изображение</label>
            <input name="image" type="file"
                accept="image/jpeg,image/png,image/webp">
        `;
    }

    if (item) {
        const form = $('itemForm');

        form.elements.name.value = item.name || '';

        if (type === 'product') {
            form.elements.description.value = item.description || '';
            form.elements.price.value = item.price;
            form.elements.category_id.value = item.category_id || '';
        }
    }

    $('modal').classList.remove('hidden');
}

function closeModal() {
    $('modal').classList.add('hidden');
    $('itemForm').reset();
    editingId = null;
    editingType = null;
}

$('addProductBtn').addEventListener('click', () => {
    openModal('product');
});

$('addCategoryBtn').addEventListener('click', () => {
    openModal('category');
});

$('closeModal').addEventListener('click', closeModal);
$('cancelModal').addEventListener('click', closeModal);

// СОХРАНЕНИЕ ТОВАРА И КАТЕГОРИИ

$('itemForm').addEventListener('submit', async (event) => {
    event.preventDefault();

    const formData = new FormData(event.target);

    const type = editingType;
    const id = editingId;

    const url = type === 'product'
        ? '/api/products'
        : '/api/categories';

    try {
        await api(id ? `${url}/${id}` : url, {
            method: id ? 'PUT' : 'POST',
            body: formData
        });

        closeModal();

        await loadCategories();
        await loadProducts();

        $('totalProducts').textContent = products.length;
        $('totalCategories').textContent = categories.length;

        renderRecentProducts();

        showToast(id ? 'Изменения сохранены' : 'Успешно добавлено');

    } catch (error) {
        $('formError').textContent = error.message;
    }
});

// ИЗМЕНЕНИЕ И УДАЛЕНИЕ

document.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-action]');

    if (!button) return;

    const id = Number(button.dataset.id);
    const action = button.dataset.action;

    if (action === 'edit-product') {
        const product = products.find(item => item.id === id);
        if (product) openModal('product', product);
    }

    if (action === 'edit-category') {
        const category = categories.find(item => item.id === id);
        if (category) openModal('category', category);
    }

    if (action === 'delete-product' || action === 'delete-category') {
        const confirmed = confirm('Вы действительно хотите удалить запись?');

        if (!confirmed) return;

        const type = action === 'delete-product'
            ? 'products'
            : 'categories';

        try {
            await api(`/api/${type}/${id}`, {
                method: 'DELETE'
            });

            await loadCategories();
            await loadProducts();

            $('totalProducts').textContent = products.length;
            $('totalCategories').textContent = categories.length;

            renderRecentProducts();

            showToast('Запись удалена');
        } catch (error) {
            showToast(error.message);
        }
    }
});

// ФИЛЬТРЫ

let filterTimer;

$('productSearch').addEventListener('input', () => {
    clearTimeout(filterTimer);
    filterTimer = setTimeout(loadProducts, 300);
});

$('categoryFilter').addEventListener('change', loadProducts);
$('priceFrom').addEventListener('change', loadProducts);
$('priceTo').addEventListener('change', loadProducts);

$('resetFilters').addEventListener('click', () => {
    $('productSearch').value = '';
    $('categoryFilter').value = '';
    $('priceFrom').value = '';
    $('priceTo').value = '';

    loadProducts();
});

// ПРОВЕРКА СЕССИИ ПРИ ОТКРЫТИИ

async function initializeApp() {
    try {
        await getCsrfToken();

        const data = await api('/api/auth/me');

        if (data.authenticated) {
            $('adminName').textContent = data.user.username;

            $('loginScreen').classList.add('hidden');
            $('adminScreen').classList.remove('hidden');

            await loadDashboard();
        }
    } catch (error) {
        $('loginScreen').classList.remove('hidden');
        $('adminScreen').classList.add('hidden');
    }
}

initializeApp();
