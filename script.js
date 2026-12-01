
const KEY = 'myKlarnaTracker.v1';

let purchases = loadData();
let editingId = null;

const $ = id => document.getElementById(id);

function loadData() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]');
  } catch {
    return [];
  }
}

function saveData() {
  localStorage.setItem(KEY, JSON.stringify(purchases));
  render();
}

function money(n) {
  return new Intl.NumberFormat('en-IE', {
    style: 'currency',
    currency: 'EUR'
  }).format(Number(n) || 0);
}

function dateText(s) {
  if (!s) return '—';

  return new Date(s + 'T12:00:00').toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

function today() {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function statusOf(p) {
  if (Number(p.remaining) <= 0) return 'paid';

  const due = new Date(p.due + 'T23:59:59');

  if (due < today()) return 'overdue';

  return 'active';
}

// UPDATE DASHBOARD AND PURCHASE LIST

function render() {
  const active = purchases.filter(p => statusOf(p) !== 'paid');

  const overdue = active.filter(p => statusOf(p) === 'overdue');

  $('totalOwed').textContent = money(
    active.reduce((s, p) => s + Number(p.remaining), 0)
  );

  $('activeCount').textContent = active.length;
  $('overdueCount').textContent = overdue.length;

  const upcoming = active
    .filter(p => new Date(p.due + 'T23:59:59') >= today())
    .sort((a, b) => a.due.localeCompare(b.due))[0];

  $('nextDue').textContent = upcoming
    ? dateText(upcoming.due).replace(/, \d{4}$/, '')
    : '—';

  $('nextDueShop').textContent = upcoming
    ? upcoming.shop
    : 'Nothing coming up';

  const q = $('search').value.toLowerCase();
  const filter = $('statusFilter').value;

  const shown = purchases
    .filter(p =>
      (p.shop + ' ' + (p.notes || '')).toLowerCase().includes(q) &&
      (
        filter === 'all' ||
        (filter === 'overdue'
          ? statusOf(p) === 'overdue'
          : statusOf(p) === filter)
      )
    )
    .sort((a, b) => a.due.localeCompare(b.due));

  $('purchaseRows').innerHTML = shown.map(p => {
    const st = statusOf(p);

    const dueClass = st === 'overdue'
      ? 'overdue'
      : (
        st === 'active' &&
        new Date(p.due + 'T23:59:59') - today() < 7 * 86400000
          ? 'soon'
          : ''
      );

    return `
      <tr>
        <td>
          <div class="shop">${esc(p.shop)}</div>
          <div class="date">Bought ${dateText(p.purchaseDate)}</div>
        </td>

        <td>${money(p.original)}</td>

        <td class="amount">${money(p.remaining)}</td>

        <td class="due ${dueClass}">${dateText(p.due)}</td>

        <td>
          <span class="status ${st === 'paid' ? 'paid' : 'active'}">
            ${st === 'paid' ? 'Paid' : st === 'overdue' ? 'Overdue' : 'Active'}
          </span>
        </td>

        <td>
          <div class="actions">
            <button class="icon-btn" data-edit="${p.id}">
              Edit
            </button>

            ${st !== 'paid' ? `
              <button class="icon-btn" data-paid="${p.id}" title="Mark paid">
                ✓
              </button>
            ` : ''}

            <button class="icon-btn" data-delete="${p.id}" title="Delete">
              ×
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  $('emptyState').style.display = shown.length ? 'none' : 'block';

  $('emptyState').innerHTML = purchases.length
    ? '<div style="font-size:30px">⌕</div><strong>No matching purchases</strong>Try another search or filter.'
    : '<div style="font-size:30px">♡</div><strong>No purchases yet</strong>Add your first Klarna purchase to get started.';
}

// PROTECT SHOP NAMES FROM HTML INJECTION

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

// OPEN ADD / EDIT WINDOW

function openModal(p = null) {
  editingId = p?.id || null;

  $('modalTitle').textContent = p
    ? 'Edit purchase'
    : 'Add a purchase';

  $('shop').value = p?.shop || '';

  $('purchaseDate').value = p?.purchaseDate ||
    new Date().toISOString().slice(0, 10);

  $('dueDate').value = p?.due || '';

  $('originalAmount').value = p?.original ?? '';

  $('remainingAmount').value = p?.remaining ?? '';

  $('notes').value = p?.notes || '';

  $('modalBackdrop').classList.add('show');

  $('shop').focus();
}

function closeModal() {
  $('modalBackdrop').classList.remove('show');

  $('purchaseForm').reset();

  editingId = null;
}

// BUTTON EVENTS

$('addBtn').onclick = () => openModal();

$('closeModal').onclick = closeModal;

$('cancelBtn').onclick = closeModal;

$('modalBackdrop').addEventListener('click', e => {
  if (e.target === $('modalBackdrop')) {
    closeModal();
  }
});

// SAVE PURCHASE

$('purchaseForm').onsubmit = e => {
  e.preventDefault();

  const original = Number($('originalAmount').value);
  const remaining = Number($('remainingAmount').value);

  if (remaining > original) {
    alert('The amount still owed cannot be higher than the original amount.');
    return;
  }

  const p = {
    id: editingId || crypto.randomUUID(),

    shop: $('shop').value.trim(),

    purchaseDate: $('purchaseDate').value,

    due: $('dueDate').value,

    original,

    remaining,

    notes: $('notes').value.trim()
  };

  if (editingId) {
    purchases = purchases.map(x =>
      x.id === editingId ? p : x
    );
  } else {
    purchases.push(p);
  }

  saveData();

  closeModal();
};

// EDIT / DELETE / MARK AS PAID

$('purchaseRows').addEventListener('click', e => {
  const edit = e.target.dataset.edit;
  const del = e.target.dataset.delete;
  const paid = e.target.dataset.paid;

  if (edit) {
    const p = purchases.find(x => x.id === edit);

    if (p) openModal(p);
  }

  if (del && confirm('Delete this purchase? This cannot be undone.')) {
    purchases = purchases.filter(x => x.id !== del);

    saveData();
  }

  if (paid) {
    const p = purchases.find(x => x.id === paid);

    if (p) {
      p.remaining = 0;

      saveData();
    }
  }
});

// SEARCH AND FILTER

$('search').oninput = render;

$('statusFilter').onchange = render;

// CUSTOM CURSOR SELECTOR

$('cursorStyle').onchange = e => {
  document.body.classList.remove(
    'cursor-pink',
    'cursor-sparkle'
  );

  if (e.target.value !== 'default') {
    document.body.classList.add('cursor-' + e.target.value);
  }
};

// EXPORT DATA BACKUP

$('exportBtn').onclick = () => {
  const blob = new Blob(
    [JSON.stringify(purchases, null, 2)],
    { type: 'application/json' }
  );

  const a = document.createElement('a');

  a.href = URL.createObjectURL(blob);

  a.download = 'klarna-tracker-backup.json';

  a.click();

  URL.revokeObjectURL(a.href);
};

// IMPORT DATA BACKUP

$('importBtn').onclick = () => {
  $('importFile').click();
};

$('importFile').onchange = async e => {
  const file = e.target.files[0];

  if (!file) return;

  try {
    const data = JSON.parse(await file.text());

    if (
      !Array.isArray(data) ||
      !data.every(p =>
        p.shop &&
        p.purchaseDate &&
        p.due &&
        Number.isFinite(Number(p.remaining))
      )
    ) {
      throw Error();
    }

    if (confirm('Import backup and replace the purchases currently saved in this browser?')) {
      purchases = data;

      saveData();

      alert('Backup imported.');
    }

  } catch {
    alert('That file does not look like a valid Klarna Tracker backup.');
  }

  e.target.value = '';
};

// CLEAR ALL PURCHASES

$('clearBtn').onclick = () => {
  if (confirm('Delete every purchase saved in this browser? Export a backup first if you may need it.')) {
    purchases = [];

    saveData();
  }
};

// INITIALISE WEBSITE

render();
