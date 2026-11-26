/**
 * Expense & Budget Visualizer — app.js
 * Vanilla JS, no framework. All data stored in Local Storage.
 *
 * Sections:
 *   1. Constants & Config
 *   2. Local Storage Layer        (Task 3)
 *   3. App State                  (Task 4)
 *   4. Category Color Mapping
 *   5. Render: Balance            (Task 4)
 *   6. Render: Transaction List   (Task 4 / Task 6)
 *   7. Render: Pie Chart          (Task 4)
 *   8. Render: Category Select    (Task 5)
 *   9. Master Render
 *  10. Input Form                 (Task 5)
 *  11. Delete Transaction         (Task 6)
 *  12. Custom Categories          (Task 7)
 *  13. Sort Control               (Task 8)
 *  14. Dark / Light Mode          (Task 9)
 *  15. Init                       (Task 10)
 */

/* ═══════════════════════════════════════════════════════
   1. CONSTANTS & CONFIG
═══════════════════════════════════════════════════════ */

/** Local Storage keys */
const LS_TRANSACTIONS = 'evb_transactions';
const LS_CATEGORIES   = 'evb_categories';
const LS_THEME        = 'evb_theme';

/** Categories shipped with the app by default */
const DEFAULT_CATEGORIES = ['Food', 'Transport', 'Fun'];

/**
 * Predefined colors for the default categories and a palette
 * for user-defined ones (cycled / hashed).
 */
const CATEGORY_COLORS = {
  Food:      { bg: '#fde68a', text: '#92400e', chart: '#f59e0b' },
  Transport: { bg: '#bfdbfe', text: '#1e40af', chart: '#3b82f6' },
  Fun:       { bg: '#d9f99d', text: '#3f6212', chart: '#84cc16' },
};

/** Fallback palette for custom categories (cycled by index) */
const PALETTE = [
  { bg: '#fca5a5', text: '#7f1d1d', chart: '#ef4444' },
  { bg: '#c4b5fd', text: '#4c1d95', chart: '#8b5cf6' },
  { bg: '#86efac', text: '#14532d', chart: '#22c55e' },
  { bg: '#fdba74', text: '#7c2d12', chart: '#f97316' },
  { bg: '#67e8f9', text: '#164e63', chart: '#06b6d4' },
  { bg: '#f9a8d4', text: '#831843', chart: '#ec4899' },
  { bg: '#a5b4fc', text: '#312e81', chart: '#6366f1' },
];

/* ═══════════════════════════════════════════════════════
   2. LOCAL STORAGE LAYER
═══════════════════════════════════════════════════════ */

/**
 * Reads and returns all persisted data.
 * Falls back to sensible defaults when nothing is stored yet.
 * @returns {{ transactions: Array, categories: string[], theme: string }}
 */
function loadData() {
  let transactions = [];
  let categories   = [...DEFAULT_CATEGORIES];
  let theme        = 'light';

  try {
    const rawTx   = localStorage.getItem(LS_TRANSACTIONS);
    const rawCats = localStorage.getItem(LS_CATEGORIES);
    const rawTheme = localStorage.getItem(LS_THEME);

    if (rawTx)    transactions = JSON.parse(rawTx);
    if (rawCats)  categories   = JSON.parse(rawCats);
    if (rawTheme) theme        = rawTheme;
  } catch (err) {
    console.warn('Failed to parse Local Storage data, using defaults.', err);
  }

  return { transactions, categories, theme };
}

/** Persists the transactions array to Local Storage. */
function saveTransactions(arr) {
  localStorage.setItem(LS_TRANSACTIONS, JSON.stringify(arr));
}

/** Persists the categories array to Local Storage. */
function saveCategories(arr) {
  localStorage.setItem(LS_CATEGORIES, JSON.stringify(arr));
}

/** Persists the theme preference to Local Storage. */
function saveTheme(value) {
  localStorage.setItem(LS_THEME, value);
}

/* ═══════════════════════════════════════════════════════
   3. APP STATE
═══════════════════════════════════════════════════════ */

/** Module-level state — single source of truth for the whole UI. */
let state = {
  transactions: [],   // Array of transaction objects
  categories:   [],   // Array of category name strings
  theme:        'light',
  sortMode:     'default', // 'default' | 'amount-asc' | 'amount-desc' | 'category'
};

/** Chart.js instance (kept so we can destroy/recreate on data change). */
let chartInstance = null;

/* ═══════════════════════════════════════════════════════
   4. CATEGORY COLOR MAPPING
═══════════════════════════════════════════════════════ */

/**
 * Returns the color object for a given category name.
 * Default categories have fixed colors; custom categories get a
 * deterministic palette entry based on their position in the list.
 * @param {string} category
 * @returns {{ bg: string, text: string, chart: string }}
 */
function getCategoryColor(category) {
  if (CATEGORY_COLORS[category]) return CATEGORY_COLORS[category];

  // For custom categories: stable index based on their position in state
  const customIndex = state.categories
    .filter(c => !DEFAULT_CATEGORIES.includes(c))
    .indexOf(category);

  const idx = customIndex >= 0 ? customIndex : 0;
  return PALETTE[idx % PALETTE.length];
}

/* ═══════════════════════════════════════════════════════
   5. RENDER: BALANCE
═══════════════════════════════════════════════════════ */

/** Updates the total-balance display at the top of the page. */
function renderBalance() {
  const total = state.transactions.reduce((sum, tx) => sum + tx.amount, 0);
  document.getElementById('balance-amount').textContent =
    formatCurrency(total);
}

/** Formats a number as a USD currency string (e.g. $12.50). */
function formatCurrency(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(value);
}

/* ═══════════════════════════════════════════════════════
   6. RENDER: TRANSACTION LIST
═══════════════════════════════════════════════════════ */

/**
 * Builds and injects all transaction rows into the list element.
 * Uses the current sortMode to order items.
 */
function renderList() {
  const listEl = document.getElementById('transaction-list');
  listEl.innerHTML = '';

  const sorted = getSortedTransactions();

  if (sorted.length === 0) {
    // Empty state
    const li = document.createElement('li');
    li.className = 'list-empty';
    li.innerHTML = `
      <span class="empty-icon">📭</span>
      No transactions yet. Add one above!
    `;
    listEl.appendChild(li);
    return;
  }

  sorted.forEach(tx => {
    const color = getCategoryColor(tx.category);

    const li = document.createElement('li');
    li.className = 'transaction-item';
    li.dataset.id = tx.id;

    li.innerHTML = `
      <div class="transaction-info">
        <span class="transaction-name" title="${escapeHtml(tx.name)}">${escapeHtml(tx.name)}</span>
        <span
          class="transaction-category"
          style="background:${color.bg}; color:${color.text};"
        >${escapeHtml(tx.category)}</span>
      </div>
      <span class="transaction-amount">${formatCurrency(tx.amount)}</span>
      <button
        class="btn btn-danger"
        aria-label="Delete ${escapeHtml(tx.name)}"
        data-delete-id="${tx.id}"
      >✕</button>
    `;

    listEl.appendChild(li);
  });
}

/** Returns a safe HTML-escaped version of a string. */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* ═══════════════════════════════════════════════════════
   7. RENDER: PIE CHART
═══════════════════════════════════════════════════════ */

/**
 * Groups transactions by category, then draws or redraws the
 * Chart.js doughnut/pie chart. Shows an empty message when there
 * are no transactions.
 */
function renderChart() {
  const canvas  = document.getElementById('spending-chart');
  const emptyEl = document.getElementById('chart-empty');

  if (state.transactions.length === 0) {
    // No data: show message, hide canvas
    canvas.style.display = 'none';
    emptyEl.style.display = 'block';

    if (chartInstance) {
      chartInstance.destroy();
      chartInstance = null;
    }
    return;
  }

  // Show canvas, hide empty message
  canvas.style.display = 'block';
  emptyEl.style.display = 'none';

  // Aggregate spending per category
  const totals = {};
  state.transactions.forEach(tx => {
    totals[tx.category] = (totals[tx.category] || 0) + tx.amount;
  });

  const labels = Object.keys(totals);
  const data   = labels.map(cat => totals[cat]);
  const colors = labels.map(cat => getCategoryColor(cat).chart);

  if (chartInstance) {
    // Update existing chart in-place (smoother animation)
    chartInstance.data.labels = labels;
    chartInstance.data.datasets[0].data   = data;
    chartInstance.data.datasets[0].backgroundColor = colors;
    chartInstance.update();
  } else {
    // Create a fresh chart
    const ctx = canvas.getContext('2d');
    chartInstance = new Chart(ctx, {
      type: 'pie',
      data: {
        labels,
        datasets: [{
          data,
          backgroundColor: colors,
          borderWidth: 2,
          borderColor: state.theme === 'dark' ? '#1a1a2e' : '#ffffff',
          hoverOffset: 8,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: true,
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              color: state.theme === 'dark' ? '#e8eaf0' : '#1a1a2e',
              padding: 16,
              font: { size: 13, family: "'Segoe UI', system-ui, sans-serif" },
              usePointStyle: true,
              pointStyleWidth: 10,
            },
          },
          tooltip: {
            callbacks: {
              label(context) {
                const val   = context.parsed;
                const total = context.dataset.data.reduce((a, b) => a + b, 0);
                const pct   = ((val / total) * 100).toFixed(1);
                return ` ${formatCurrency(val)} (${pct}%)`;
              },
            },
          },
        },
      },
    });
  }
}

/**
 * Updates chart colors (borders + legend text) when the theme changes
 * without fully rebuilding the chart.
 */
function updateChartTheme() {
  if (!chartInstance) return;
  const isDark = state.theme === 'dark';
  chartInstance.data.datasets[0].borderColor = isDark ? '#1a1a2e' : '#ffffff';
  chartInstance.options.plugins.legend.labels.color = isDark ? '#e8eaf0' : '#1a1a2e';
  chartInstance.update();
}

/* ═══════════════════════════════════════════════════════
   8. RENDER: CATEGORY SELECT
═══════════════════════════════════════════════════════ */

/**
 * Repopulates the category <select> in the transaction form
 * from state.categories.
 */
function renderCategorySelect() {
  const select = document.getElementById('category');
  const current = select.value; // preserve selection if possible

  select.innerHTML = '';
  state.categories.forEach(cat => {
    const opt = document.createElement('option');
    opt.value       = cat;
    opt.textContent = cat;
    select.appendChild(opt);
  });

  // Restore previously selected value if it still exists
  if (state.categories.includes(current)) {
    select.value = current;
  }
}

/* ═══════════════════════════════════════════════════════
   9. MASTER RENDER
═══════════════════════════════════════════════════════ */

/**
 * Full re-render: balance, category select, list, chart.
 * Called after any state mutation.
 */
function render() {
  renderBalance();
  renderCategorySelect();
  renderList();
  renderChart();
}

/* ═══════════════════════════════════════════════════════
   10. INPUT FORM (FR-1)
═══════════════════════════════════════════════════════ */

/** Displays an inline validation error message on the form. */
function showFormError(message) {
  const errorEl = document.getElementById('form-error');
  errorEl.textContent = message;
}

/** Clears the inline validation error message. */
function clearFormError() {
  document.getElementById('form-error').textContent = '';
}

/**
 * Handles the transaction form submit event.
 * Validates inputs, creates a transaction object, updates state,
 * saves to Local Storage, and triggers a re-render.
 * @param {Event} e
 */
function handleFormSubmit(e) {
  e.preventDefault();
  clearFormError();

  const nameInput   = document.getElementById('item-name');
  const amountInput = document.getElementById('amount');
  const catSelect   = document.getElementById('category');

  const name     = nameInput.value.trim();
  const amount   = parseFloat(amountInput.value);
  const category = catSelect.value;

  // Validation
  if (!name) {
    showFormError('Please enter an item name.');
    nameInput.focus();
    return;
  }
  if (!amountInput.value || isNaN(amount) || amount <= 0) {
    showFormError('Please enter a valid amount greater than zero.');
    amountInput.focus();
    return;
  }
  if (!category) {
    showFormError('Please select a category.');
    catSelect.focus();
    return;
  }

  // Build transaction object
  const transaction = {
    id:        generateId(),
    name,
    amount:    parseFloat(amount.toFixed(2)),
    category,
    createdAt: Date.now(),
  };

  // Mutate state → persist → re-render
  state.transactions.push(transaction);
  saveTransactions(state.transactions);
  render();

  // Reset form fields (keep category selection for quick repeat entries)
  nameInput.value   = '';
  amountInput.value = '';
  nameInput.focus();
}

/** Generates a unique ID for a transaction. */
function generateId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

/** Clears the form error when the user starts typing again. */
function attachFormInputListeners() {
  ['item-name', 'amount', 'category'].forEach(id => {
    document.getElementById(id).addEventListener('input', clearFormError);
    document.getElementById(id).addEventListener('change', clearFormError);
  });
}

/* ═══════════════════════════════════════════════════════
   11. DELETE TRANSACTION (FR-2 / Task 6)
═══════════════════════════════════════════════════════ */

/**
 * Removes a transaction by id from state, persists, and re-renders.
 * @param {string} id
 */
function deleteTransaction(id) {
  state.transactions = state.transactions.filter(tx => tx.id !== id);
  saveTransactions(state.transactions);
  render();
}

/**
 * Event delegation: a single click handler on the transaction list
 * catches all delete button clicks.
 */
function attachListDeleteListener() {
  document.getElementById('transaction-list').addEventListener('click', e => {
    const btn = e.target.closest('[data-delete-id]');
    if (btn) {
      deleteTransaction(btn.dataset.deleteId);
    }
  });
}

/* ═══════════════════════════════════════════════════════
   12. CUSTOM CATEGORIES (FR-5 / Task 7)
═══════════════════════════════════════════════════════ */

/** Displays an inline error in the custom-category section. */
function showCategoryError(message) {
  document.getElementById('category-error').textContent = message;
}

/** Clears the custom-category inline error. */
function clearCategoryError() {
  document.getElementById('category-error').textContent = '';
}

/**
 * Validates and adds a new category to state.
 * @param {string} name  — raw input from the user
 */
function addCategory(name) {
  const trimmed = name.trim();
  if (!trimmed) {
    showCategoryError('Category name cannot be empty.');
    return;
  }
  // Case-insensitive duplicate check
  const duplicate = state.categories.some(
    c => c.toLowerCase() === trimmed.toLowerCase()
  );
  if (duplicate) {
    showCategoryError(`"${trimmed}" already exists.`);
    return;
  }

  // Persist and re-render
  state.categories.push(trimmed);
  saveCategories(state.categories);
  renderCategorySelect();
  renderChart(); // chart legend may need refreshing

  clearCategoryError();
  document.getElementById('new-category').value = '';
  document.getElementById('category').value = trimmed; // auto-select new category
}

/** Wires up the Add Category button and Enter-key support. */
function attachCustomCategoryListeners() {
  const btn   = document.getElementById('add-category-btn');
  const input = document.getElementById('new-category');

  btn.addEventListener('click', () => addCategory(input.value));
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addCategory(input.value);
    }
  });
  input.addEventListener('input', clearCategoryError);
}

/* ═══════════════════════════════════════════════════════
   13. SORT CONTROL (FR-6 / Task 8)
═══════════════════════════════════════════════════════ */

/**
 * Returns a sorted copy of state.transactions according to the
 * current sortMode. Never mutates state.transactions.
 * @returns {Array}
 */
function getSortedTransactions() {
  const copy = [...state.transactions];

  switch (state.sortMode) {
    case 'amount-asc':
      return copy.sort((a, b) => a.amount - b.amount);
    case 'amount-desc':
      return copy.sort((a, b) => b.amount - a.amount);
    case 'category':
      return copy.sort((a, b) => a.category.localeCompare(b.category));
    default:
      // 'default': preserve insertion order (most recent first for UX)
      return copy.reverse();
  }
}

/** Updates state.sortMode and re-renders only the list (chart/balance unaffected). */
function setSortMode(mode) {
  state.sortMode = mode;
  renderList();
}

/** Wires up the sort <select>. */
function attachSortListener() {
  document.getElementById('sort-select').addEventListener('change', e => {
    setSortMode(e.target.value);
  });
}

/* ═══════════════════════════════════════════════════════
   14. DARK / LIGHT MODE (FR-7 / Task 9)
═══════════════════════════════════════════════════════ */

/**
 * Applies a theme by toggling the data-theme attribute on <html>,
 * updating the toggle button icon, and persisting the preference.
 * @param {'light'|'dark'} value
 */
function applyTheme(value) {
  state.theme = value;
  document.documentElement.setAttribute('data-theme', value);

  // Update the button icon
  const toggleBtn  = document.getElementById('theme-toggle');
  const iconEl     = toggleBtn.querySelector('.toggle-icon');
  iconEl.textContent = value === 'dark' ? '☀️' : '🌙';
  toggleBtn.setAttribute('aria-label',
    value === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
  );

  saveTheme(value);
  updateChartTheme();
}

/** Wires up the dark/light toggle button. */
function attachThemeToggleListener() {
  document.getElementById('theme-toggle').addEventListener('click', () => {
    applyTheme(state.theme === 'dark' ? 'light' : 'dark');
  });
}

/* ═══════════════════════════════════════════════════════
   15. INIT (Task 10)
═══════════════════════════════════════════════════════ */

/**
 * Entry point. Runs once on DOMContentLoaded.
 * Loads persisted data, hydrates state, attaches all listeners,
 * and performs the initial render.
 */
function init() {
  // Load persisted data
  const saved = loadData();
  state.transactions = saved.transactions;
  state.categories   = saved.categories;
  state.theme        = saved.theme;
  state.sortMode     = 'default';

  // Apply persisted theme before first render (prevents flash)
  applyTheme(state.theme);

  // Wire up all event listeners
  document.getElementById('transaction-form').addEventListener('submit', handleFormSubmit);
  attachFormInputListeners();
  attachListDeleteListener();
  attachCustomCategoryListeners();
  attachSortListener();
  attachThemeToggleListener();

  // Initial render
  render();
}

// Bootstrap the app
document.addEventListener('DOMContentLoaded', init);
