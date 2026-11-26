# Spec: Expense & Budget Visualizer

## Overview

A mobile-friendly, single-page web app for tracking daily spending. Users add
transactions with a name, amount, and category. The app shows a running total
balance, a scrollable transaction history, and a live pie chart of spending by
category. All data lives in the browser via Local Storage — no backend required.

---

## Requirements

### Functional Requirements

#### FR-1 — Transaction Input Form
- Fields: Item Name (text), Amount (number), Category (select)
- Default categories: Food, Transport, Fun
- On submit: validate all fields are non-empty and amount > 0; show an inline
  error message if validation fails
- On valid submit: add the transaction to the list, update balance and chart,
  clear the form

#### FR-2 — Transaction List
- Displays all recorded transactions in a scrollable list
- Each row shows: item name, category badge, formatted amount
- Each row has a delete button; deleting updates balance and chart immediately
- Empty state: shows a friendly placeholder message when there are no transactions

#### FR-3 — Total Balance
- Shown prominently at the top of the page
- Reflects the sum of all transaction amounts
- Updates in real time on every add or delete

#### FR-4 — Pie Chart (Chart.js)
- Renders spending distribution by category
- Loaded from Chart.js CDN; no local copy needed
- Redraws automatically on every add or delete
- Shows a placeholder/message when there is no data

#### FR-5 — Custom Categories (Optional Challenge 1)
- An input that lets users type and add a new category name
- New categories appear in the Category dropdown immediately
- Persisted in Local Storage alongside transactions

#### FR-6 — Sort Transactions (Optional Challenge 2)
- A sort control above the transaction list
- Sort options: Default (insertion order), Amount (ascending/descending),
  Category (A–Z)
- Sorting is a view-only operation; it does not reorder the stored array

#### FR-7 — Dark / Light Mode Toggle (Optional Challenge 3)
- A toggle button (e.g. sun/moon icon) in the header
- Switches between a light theme and a dark theme
- Preference is persisted in Local Storage and restored on page load

### Non-Functional Requirements

| ID    | Requirement |
|-------|-------------|
| NFR-1 | Clean, minimal interface; no complex setup required |
| NFR-2 | Fast load; interactions feel instantaneous |
| NFR-3 | Clear visual hierarchy, readable typography, mobile-friendly layout |

### Technical Constraints

| ID   | Constraint |
|------|------------|
| TC-1 | HTML + CSS + Vanilla JS only. No frameworks. No build step. |
| TC-2 | Browser Local Storage API for all persistence |
| TC-3 | Works in Chrome, Firefox, Edge, Safari (modern versions) |

---

## Design

### Layout (single page, top-to-bottom)

```
┌─────────────────────────────────────┐
│  Header: title + dark/light toggle  │
├─────────────────────────────────────┤
│  Balance Card  (total balance)      │
├──────────────────┬──────────────────┤
│  Input Form      │  Pie Chart       │
│  (add tx)        │  (Chart.js)      │
├──────────────────┴──────────────────┤
│  Custom Category Input              │
├─────────────────────────────────────┤
│  Sort Controls                      │
│  Transaction List (scrollable)      │
└─────────────────────────────────────┘
```

On mobile (≤ 600 px) the two-column section collapses to a single column
(form on top, chart below).

### Data Model

```js
// Single transaction object
{
  id: string,          // crypto.randomUUID() or Date.now().toString()
  name: string,        // item name
  amount: number,      // positive number
  category: string,    // one of the category names
  createdAt: number    // Date.now() timestamp
}

// Local Storage keys
"evb_transactions"  → JSON array of transaction objects
"evb_categories"    → JSON array of category name strings
"evb_theme"         → "light" | "dark"
```

### Color & Theme

- Light theme: white background, dark text, accent blue (`#4f8ef7`).
- Dark theme: `#1a1a2e` background, light text, same accent blue.
- Category badges use distinct pastel/vibrant colors mapped per category name
  (hash-based fallback for user-defined categories).
- Chart slices use the same color mapping as badges for visual consistency.

### Error / Empty States

- Form validation error: red inline message below the submit button, cleared on
  the next valid submit or when the user starts typing again.
- Empty transaction list: centered text "No transactions yet. Add one above!"
- Empty chart: canvas hidden; short message shown in its place.

---

## Tasks

### Task 1 — Project Scaffold
- [ ] Create folder structure: `css/`, `js/`, `index.html` in root
- [ ] Write `index.html` with semantic HTML skeleton (header, main, sections)
- [ ] Link `css/style.css` and `js/app.js` in `index.html`
- [ ] Add Chart.js CDN `<script>` tag

### Task 2 — CSS: Base Styles & Layout
- [ ] CSS custom properties (variables) for light theme colors, spacing, fonts
- [ ] Dark theme overrides on `[data-theme="dark"]`
- [ ] Responsive two-column → one-column grid layout
- [ ] Balance card styles
- [ ] Form styles (inputs, select, button, error message)
- [ ] Transaction list and row styles (category badge, delete button)
- [ ] Chart container styles
- [ ] Dark/light toggle button styles

### Task 3 — JS: Local Storage Layer
- [ ] `loadData()` — reads and parses all three LS keys; returns defaults if empty
- [ ] `saveTransactions(arr)` — serializes and writes the transactions array
- [ ] `saveCategories(arr)` — serializes and writes the categories array
- [ ] `saveTheme(value)` — writes the theme string
- [ ] All functions are pure utilities called by the rest of the app

### Task 4 — JS: Core App State & Render Pipeline
- [ ] Module-level state: `transactions`, `categories`, `theme`, `sortMode`
- [ ] `render()` — master function that calls all sub-renders in order
- [ ] `renderBalance()` — sums amounts, formats as currency, updates DOM
- [ ] `renderList()` — builds transaction rows, attaches delete handlers
- [ ] `renderChart()` — groups by category, calls Chart.js to draw/update

### Task 5 — JS: Input Form (FR-1)
- [ ] Populate the category `<select>` from state
- [ ] `handleFormSubmit(e)` — validate, build transaction object, push to state,
      save, re-render
- [ ] Show / clear inline validation error

### Task 6 — JS: Delete Transaction (FR-2)
- [ ] `deleteTransaction(id)` — filter from state, save, re-render
- [ ] Confirm step (optional; keep UX snappy, so no confirm dialog by default)

### Task 7 — JS: Custom Categories (FR-5)
- [ ] `addCategory(name)` — validate non-empty & not duplicate, push to state,
      save, refresh category select, re-render chart
- [ ] Wire up the custom-category input and button

### Task 8 — JS: Sort Control (FR-6)
- [ ] `setSortMode(mode)` — update `sortMode`, re-render list only
- [ ] `getSortedTransactions()` — returns a sorted copy without mutating state
- [ ] Wire up the sort `<select>`

### Task 9 — JS: Dark / Light Mode (FR-7)
- [ ] `applyTheme(value)` — sets `data-theme` on `<html>`, saves to LS
- [ ] Toggle button handler
- [ ] Load and apply persisted theme on startup

### Task 10 — Integration & Polish
- [ ] Wire all modules together in a single `init()` called on `DOMContentLoaded`
- [ ] Test all user flows: add, delete, custom category, sort, theme toggle
- [ ] Verify Local Storage persistence across page reloads
- [ ] Check mobile layout at 375 px and 768 px
- [ ] Add code comments for major sections

---

## File Map

```
project-root/
├── index.html
├── css/
│   └── style.css
├── js/
│   └── app.js
└── .kiro/
    ├── specs/
    │   └── expense-budget-visualizer.md   ← this file
    └── steering/
```
