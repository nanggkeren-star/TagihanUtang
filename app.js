/* Pencatatan Utang - LocalStorage + Download PNG/PDF
   Simpan file ini sebagai app.js (non-module). */

const STORAGE_KEY = 'debt_data_v1';

// DOM
const tbody = document.querySelector('#table tbody');
const sumTotal = document.getElementById('sumTotal');
const sumUnpaid = document.getElementById('sumUnpaid');
const sumPaid = document.getElementById('sumPaid');
const btnAdd = document.getElementById('btnAdd');
const qInput = document.getElementById('q');

const modal = document.getElementById('modal');
const form = document.getElementById('form');
const modalTitle = document.getElementById('modalTitle');
const idInput = document.getElementById('id');
const nameInput = document.getElementById('name');
const amountInput = document.getElementById('amount');
const dueDateInput = document.getElementById('dueDate');
const statusSelect = document.getElementById('status');
const paidWrap = document.getElementById('paidWrap');
const paidDateInput = document.getElementById('paidDate');
const cancelBtn = document.getElementById('cancel');

let debts = [];

// Helpers
const formatCurrency = n => {
  if (!n) return 'Rp0';
  // compute digit-by-digit via toLocaleString (safe for JS numbers)
  return 'Rp' + Number(n).toLocaleString('id-ID');
};

const saveToStorage = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(debts));
const loadFromStorage = () => {
  const raw = localStorage.getItem(STORAGE_KEY);
  debts = raw ? JSON.parse(raw) : [];
};

// Init
loadFromStorage();
render();

// Event bindings
btnAdd.addEventListener('click', () => openModal());
cancelBtn.addEventListener('click', closeModal);
statusSelect.addEventListener('change', onStatusChange);
form.addEventListener('submit', onSave);
qInput.addEventListener('input', render);

function openModal(editId) {
  if (editId) {
    modalTitle.textContent = 'Edit Utang';
    const d = debts.find(x => x.id === editId);
    if (!d) return;
    idInput.value = d.id;
    nameInput.value = d.name;
    amountInput.value = d.amount;
    dueDateInput.value = d.dueDate;
    statusSelect.value = d.status;
    paidDateInput.value = d.paidDate || '';
    if (d.status === 'lunas') paidWrap.classList.remove('hidden');
    else paidWrap.classList.add('hidden');
  } else {
    modalTitle.textContent = 'Tambah Utang';
    idInput.value = '';
    form.reset();
    paidWrap.classList.add('hidden');
  }
  modal.classList.remove('hidden');
}

function closeModal() {
  modal.classList.add('hidden');
}

function onStatusChange() {
  if (statusSelect.value === 'lunas') {
    paidWrap.classList.remove('hidden');
    if (!paidDateInput.value) paidDateInput.value = new Date().toISOString().slice(0,10);
  } else {
    paidWrap.classList.add('hidden');
    paidDateInput.value = '';
  }
}

function onSave(e) {
  e.preventDefault();
  const id = idInput.value || ('d' + Date.now() + Math.floor(Math.random()*1000));
  const name = nameInput.value.trim();
  const amount = Number(amountInput.value) || 0;
  const dueDate = dueDateInput.value;
  const status = statusSelect.value;
  const paidDate = status === 'lunas' ? (paidDateInput.value || new Date().toISOString().slice(0,10)) : '';

  if (!name || !amount || !dueDate) {
    alert('Isi semua field yang wajib dulu, Paduka.');
    return;
  }

  const obj = { id, name, amount, dueDate, status, paidDate };

  const idx = debts.findIndex(x => x.id === id);
  if (idx === -1) debts.unshift(obj);
  else debts[idx] = obj;

  saveToStorage();
  render();
  closeModal();
}

// Render table + summary
function render() {
  const q = qInput.value.trim().toLowerCase();
  tbody.innerHTML = '';
  const list = debts.filter(d => d.name.toLowerCase().includes(q));
  if (list.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:18px;color:#667085">Belum ada data</td></tr>';
  } else {
    for (const d of list) {
      const tr = document.createElement('tr');

      const badge = d.status === 'lunas'
        ? `<span class="badge paid">Lunas</span>`
        : `<span class="badge unpaid">Belum</span>`;

      tr.innerHTML = `
        <td>${escapeHtml(d.name)}</td>
        <td>${formatCurrency(d.amount)}</td>
        <td>${d.dueDate || '-'}</td>
        <td>${badge}</td>
        <td>${d.paidDate || '-'}</td>
        <td class="actions">
          <button class="edit" data-id="${d.id}">Edit</button>
          <button class="toggle" data-id="${d.id}">${d.status==='lunas' ? 'Batalkan' : 'Tandai Lunas'}</button>
          <button class="download" data-id="${d.id}">${d.status==='lunas' ? 'Download Bukti' : 'Download (belum lunas)'}</button>
          <button class="delete" data-id="${d.id}">Hapus</button>
        </td>
      `;
      tbody.appendChild(tr);
    }

    // bind action buttons
    tbody.querySelectorAll('.edit').forEach(b => b.addEventListener('click', e => openModal(e.currentTarget.dataset.id)));
    tbody.querySelectorAll('.delete').forEach(b => b.addEventListener('click', e => {
      const id = e.currentTarget.dataset.id;
      if (confirm('Yakin ingin menghapus data ini?')) {
        debts = debts.filter(x => x.id !== id);
        saveToStorage();
        render();
      }
    }));
    tbody.querySelectorAll('.toggle').forEach(b => b.addEventListener('click', e => {
      const id = e.currentTarget.dataset.id;
      togglePaid(id);
    }));
    tbody.querySelectorAll('.download').forEach(b => b.addEventListener('click', e => {
      const id = e.currentTarget.dataset.id;
      const d = debts.find(x => x.id === id);
      if (!d) return;
      if (d.status !== 'lunas') {
        if (!confirm('Status utang belum lunas. Tetap mau generate bukti (akan terlihat sebagai "Belum Lunas")?')) return;
      }
      downloadReceipt(d);
    }));
  }

  // summary
  const total = debts.reduce((s, x) => s + Number(x.amount || 0), 0);
  const paidCount = debts.filter(x => x.status === 'lunas').length;
  const unpaidCount = debts.filter(x => x.status !== 'lunas').length;
  sumTotal.textContent = formatCurrency(total);
  sumPaid.textContent = paidCount;
  sumUnpaid.textContent = unpaidCount;
}

// toggle paid status quickly
function togglePaid(id) {
  const idx = debts.findIndex(x => x.id === id);
  if (idx === -1) return;
  const d = debts[idx];
  if (d.status === 'lunas') {
    if (!confirm('Batalkan status Lunas?')) return;
    d.status = 'belum';
    d.paidDate = '';
  } else {
    d.status = 'lunas';
    d.paidDate = new Date().toISOString().slice(0,10);
  }
  debts[idx] = d;
  saveToStorage();
  render();
}

// === DOWNLOAD RECEIPT (CUTE VERSION) ===
function downloadReceipt(d) {
  const wrap = document.createElement('div');
  wrap.style.width = '520px';
  wrap.style.padding = '18px';
  wrap.style.boxSizing = 'border-box';
  wrap.style.borderRadius = '18px';
  wrap.style.fontFamily = 'Poppins, "Segoe UI", Arial, sans-serif';
  wrap.style.position = 'fixed';
  wrap.style.left = '-9999px';
  wrap.style.background = 'linear-gradient(135deg,#fff8fb,#f0fbff)';
  wrap.style.color = '#102a43';
  wrap.style.border = '3px solid rgba(0,0,0,0.04)';
  wrap.style.boxShadow = '0 10px 30px rgba(2,6,23,0.08)';

  const cuteHeader = `
    <div style="display:flex;align-items:center;gap:12px;">
      <div style="width:72px;height:72px;border-radius:14px;background:linear-gradient(135deg,#ffefef,#fff1e6);display:flex;align-items:center;justify-content:center;box-shadow:0 6px 14px rgba(0,0,0,0.06);">
        <div style="font-size:30px;">🧾</div>
      </div>
      <div>
        <div style="font-weight:800;font-size:18px;color:#7b2cbf">Bukti Pelunasan</div>
        <div style="font-size:12px;color:#475569;margin-top:4px">Aplikasi Pencatatan Utang — Paduka</div>
      </div>
    </div>
  `;

  const divider = `<div style="height:1px;background:linear-gradient(90deg,#ffd6e0,transparent 20%,transparent 80%,#dbeafe);margin:12px 0;border-radius:2px;"></div>`;

  const body = `
    <div style="display:flex;gap:12px;margin-top:8px;">
      <div style="flex:1;">
        <div style="font-size:13px;color:#6b7280">Nama</div>
        <div style="font-weight:700;font-size:16px;margin-top:4px">${escapeHtml(d.name)}</div>

        <div style="font-size:13px;color:#6b7280;margin-top:10px">Jumlah</div>
        <div style="font-weight:800;font-size:20px;color:#0f172a;margin-top:4px">${formatCurrency(d.amount)}</div>
      </div>

      <div style="width:160px;">
        <div style="font-size:13px;color:#6b7280">Jatuh Tempo</div>
        <div style="font-weight:600;margin-top:4px">${d.dueDate || '-'}</div>

        <div style="font-size:13px;color:#6b7280;margin-top:12px">Tgl Pelunasan</div>
        <div style="font-weight:600;margin-top:4px">${d.paidDate || '-'}</div>

        <div style="margin-top:12px;">
          ${d.status === 'lunas' 
            ? `<span style="display:inline-block;padding:6px 8px;border-radius:999px;background:#ecfdf5;color:#065f46;font-weight:700;font-size:12px;">✅ Lunas</span>` 
            : `<span style="display:inline-block;padding:6px 8px;border-radius:999px;background:#fff7ed;color:#92400e;font-weight:700;font-size:12px;">❗ Belum Lunas</span>`}
        </div>
      </div>
    </div>
  `;

  const footer = `
    ${divider}
    <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
      <div style="font-size:13px;color:#475569;max-width:320px;">
        <div style="font-weight:700;margin-bottom:6px">Catatan:</div>
        <div style="font-size:13px;line-height:1.25">Terima kasih! Bukti ini dibuat otomatis dari aplikasi pribadi. Simpan dan bagikan jika diperlukan.</div>
      </div>

      <div style="text-align:center;">
        <div style="font-size:12px;color:#6b7280">Tanda Tangan</div>
        <div style="margin-top:8px;width:160px;height:48px;border-radius:8px;background:linear-gradient(90deg,#fff,#fff1);display:flex;align-items:center;justify-content:center;border:1px dashed rgba(0,0,0,0.08);box-shadow:0 6px 12px rgba(2,6,23,0.03);">
          <div style="font-family:'Brush Script MT',cursive;font-size:18px;color:#7b2cbf">Paduka</div>
        </div>
      </div>
    </div>
    <div style="text-align:center;margin-top:10px;font-size:11px;color:#94a3b8">ID: ${sanitizeFilename(d.id || ('bukti'+Date.now()))}</div>
  `;

  wrap.innerHTML = cuteHeader + body + footer;
  document.body.appendChild(wrap);

  const wantPDF = confirm('Simpan sebagai PDF? (OK = PDF, Cancel = PNG)');

  html2canvas(wrap, { scale: 2 }).then(canvas => {
    if (wantPDF) {
      const { jsPDF } = window.jspdf;
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const ratio = canvas.height / canvas.width;
      const imgWidth = pageWidth - 80;
      const imgHeight = imgWidth * ratio;
      pdf.addImage(imgData, 'PNG', 40, 40, imgWidth, imgHeight);
      pdf.save(`bukti-${sanitizeFilename(d.name)}.pdf`);
    } else {
      const link = document.createElement('a');
      link.download = `bukti-${sanitizeFilename(d.name)}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    }
    document.body.removeChild(wrap);
  }).catch(err => {
    alert('Gagal membuat bukti. Coba ulang atau gunakan browser lain (Chrome/Edge disarankan).');
    console.error(err);
    if (wrap.parentNode) document.body.removeChild(wrap);
  });
}

// helpers to avoid XSS & sanitize filename
function escapeHtml(s) {
  return String(s || '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
}
function sanitizeFilename(s) {
  return String(s || 'bukti').replace(/[^a-z0-9_\-\.]/gi,'_');
}
// === THEME HANDLER ===
const themeSelector = document.getElementById('themeSelector');

// muat tema tersimpan (jika ada)
const savedTheme = localStorage.getItem('app_theme') || 'terang';
applyTheme(savedTheme);
themeSelector.value = savedTheme;

// event ubah tema
themeSelector.addEventListener('change', e => {
  const val = e.target.value;
  applyTheme(val);
  localStorage.setItem('app_theme', val);
});

// fungsi penerapan tema
function applyTheme(mode) {
  const root = document.documentElement;
  document.body.setAttribute("data-theme", mode);

  switch (mode) {
    case 'gelap':
      root.style.setProperty('--bg', '#0f172a');
      root.style.setProperty('--card', '#1e293b');
      root.style.setProperty('--accent', '#38bdf8');
      root.style.setProperty('--text', '#e2e8f0');
      root.style.setProperty('--border', '#334155');
      break;

    case 'pastel':
      root.style.setProperty('--bg', '#fff8f9');
      root.style.setProperty('--card', '#ffe4f3');
      root.style.setProperty('--accent', '#ec4899');
      root.style.setProperty('--text', '#4a044e');
      root.style.setProperty('--border', '#f9a8d4');
      break;

    case 'mint':
      root.style.setProperty('--bg', '#f0fdf4');
      root.style.setProperty('--card', '#dcfce7');
      root.style.setProperty('--accent', '#22c55e');
      root.style.setProperty('--text', '#064e3b');
      root.style.setProperty('--border', '#86efac');
      break;

    case 'candy':
      root.style.setProperty('--bg', '#fdf2f8');
      root.style.setProperty('--card', '#fce7f3');
      root.style.setProperty('--accent', '#c084fc');
      root.style.setProperty('--text', '#4c1d95');
      root.style.setProperty('--border', '#f9a8d4');
      break;

    case 'sunset':
      root.style.setProperty('--bg', '#fff7ed');
      root.style.setProperty('--card', '#ffedd5');
      root.style.setProperty('--accent', '#f97316');
      root.style.setProperty('--text', '#78350f');
      root.style.setProperty('--border', '#fdba74');
      break;

    case 'frost':
      root.style.setProperty('--bg', '#ecfeff');
      root.style.setProperty('--card', '#cffafe');
      root.style.setProperty('--accent', '#06b6d4');
      root.style.setProperty('--text', '#083344');
      root.style.setProperty('--border', '#67e8f9');
      break;

    case 'sakura':
      root.style.setProperty('--bg', '#fff1f2');
      root.style.setProperty('--card', '#ffe4e6');
      root.style.setProperty('--accent', '#f472b6');
      root.style.setProperty('--text', '#831843');
      root.style.setProperty('--border', '#fecdd3');
      break;

    case 'retro':
      root.style.setProperty('--bg', '#1a103d');
      root.style.setProperty('--card', '#2e1065');
      root.style.setProperty('--accent', '#a21caf');
      root.style.setProperty('--text', '#a7f3d0');
      root.style.setProperty('--border', '#7e22ce');
      break;

    default: // terang
      root.style.setProperty('--bg', '#FDFAF6');
      root.style.setProperty('--card', '#ffffff');
      root.style.setProperty('--accent', '#a4a4a4ff');
      root.style.setProperty('--text', '#0f172a');
      root.style.setProperty('--border', '#e5e7eb');
  }

  document.body.style.background = `var(--bg)`;
  document.body.style.color = `var(--text)`;
}
