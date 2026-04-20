// Aktifkan fullscreen Auth Live jika halaman aktif
document.addEventListener('DOMContentLoaded', () => {
  const page = document.getElementById('page-monitor-auth');
  if (page && page.classList.contains('active')) {
    document.body.classList.add('authlive-full');
  }
  // Jika navigasi SPA, tambahkan juga pada nav click
  document.querySelectorAll('.nav-item').forEach(el => {
    el.addEventListener('click', () => {
      setTimeout(() => {
        if (page.classList.contains('active')) {
          document.body.classList.add('authlive-full');
        } else {
          document.body.classList.remove('authlive-full');
        }
      }, 10);
    });
  });
});
// ── Helpers ──────────────────────────────────────────────
const $ = id => document.getElementById(id);

function formatBytes(bytes) {
  if (!bytes || bytes == 0) return '0 B';
  const b = parseInt(bytes);
  if (b < 1024) return b + ' B';
  if (b < 1048576) return (b / 1024).toFixed(1) + ' KB';
  if (b < 1073741824) return (b / 1048576).toFixed(1) + ' MB';
  return (b / 1073741824).toFixed(2) + ' GB';
}

function formatDuration(seconds) {
  if (!seconds) return '—';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}j ${m}m`;
  if (m > 0) return `${m}m ${s}d`;
  return `${s}d`;
}

function formatDate(str) {
  if (!str) return '—';
  return new Date(str).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' });
}

let toastTimer;
function showToast(msg, type = 'success') {
  const t = $('toast');
  t.textContent = msg;
  t.className = `toast ${type} show`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3000);
}

async function api(method, path, body) {
  const opts = { method, headers: { 'Content-Type': 'application/json' } };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch('/api' + path, opts);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request gagal');
  return data;
}

// ── Navigation ────────────────────────────────────────────
const pageLoaders = {
  dashboard:  loadDashboard,
  sessions:   loadSessions,
  users:      loadUsers,
  nas:        loadNas,
  logs:       loadLogs,
  accounting: loadAccounting,
  monitor:      initMonitorPage,
  'monitor-auth': initMonitorPage,
  'monitor-pg':   initMonitorPage,
};

document.querySelectorAll('.nav-item').forEach(el => {
  el.addEventListener('click', e => {
    e.preventDefault();
    const page = el.dataset.page;
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    el.classList.add('active');
    $('page-' + page).classList.add('active');
    pageLoaders[page]?.();
  });
});

// ── Health Check ──────────────────────────────────────────
async function checkHealth() {
  try {
    const data = await api('GET', '/health');
    const dot  = $('db-status');
    const txt  = $('db-status-text');
    if (data.db === 'connected') {
      dot.className = 'status-dot ok';
      txt.textContent = 'DB Connected';
    } else {
      dot.className = 'status-dot error';
      txt.textContent = 'DB Error';
    }
  } catch {
    $('db-status').className = 'status-dot error';
    $('db-status-text').textContent = 'Offline';
  }
}

// ── Charts ────────────────────────────────────────────────
let chartHourly, chartMethods;

function destroyChart(c) { if (c) c.destroy(); }

async function loadDashboard() {
  try {
    const stats = await api('GET', '/stats');
    $('stat-sessions').textContent = stats.activeSessions;
    $('stat-auth').textContent     = stats.authToday;
    $('stat-reject').textContent   = stats.rejectToday;
    $('stat-users').textContent    = stats.totalUsers;
  } catch (e) { showToast(e.message, 'error'); }

  try {
    const hourly = await api('GET', '/stats/auth-hourly');
    destroyChart(chartHourly);
    chartHourly = new Chart($('chart-hourly'), {
      type: 'bar',
      data: {
        labels: hourly.map(r => r.hour + ':00'),
        datasets: [
          { label: 'Accept', data: hourly.map(r => r.accept), backgroundColor: 'rgba(34,197,94,.7)', borderRadius: 4 },
          { label: 'Reject', data: hourly.map(r => r.reject), backgroundColor: 'rgba(239,68,68,.7)', borderRadius: 4 },
        ],
      },
      options: {
        responsive: true,
        plugins: { legend: { labels: { color: '#8892a4', font: { size: 11 } } } },
        scales: {
          x: { ticks: { color: '#8892a4' }, grid: { color: 'rgba(255,255,255,.05)' } },
          y: { ticks: { color: '#8892a4' }, grid: { color: 'rgba(255,255,255,.05)' }, beginAtZero: true },
        },
      },
    });
  } catch {}

  try {
    const methods = await api('GET', '/stats/auth-methods');
    destroyChart(chartMethods);
    chartMethods = new Chart($('chart-methods'), {
      type: 'doughnut',
      data: {
        labels: methods.map(r => r.method),
        datasets: [{ data: methods.map(r => r.count), backgroundColor: ['#4f7cff','#22c55e','#f59e0b','#06b6d4'], borderWidth: 0 }],
      },
      options: {
        responsive: true,
        plugins: {
          legend: { position: 'bottom', labels: { color: '#8892a4', font: { size: 11 }, padding: 12 } },
        },
      },
    });
  } catch {}
}

// ── Sessions ──────────────────────────────────────────────
async function loadSessions() {
  const tbody = $('tbody-sessions');
  tbody.innerHTML = '<tr><td colspan="9" class="loading">Memuat...</td></tr>';
  try {
    const rows = await api('GET', '/sessions');
    if (!rows.length) { tbody.innerHTML = '<tr><td colspan="9" class="loading">Tidak ada sesi aktif</td></tr>'; return; }
    tbody.innerHTML = rows.map(r => `
      <tr>
        <td><strong>${r.username}</strong></td>
        <td>${r.framedipaddress || '—'}</td>
        <td>${r.nasipaddress}</td>
        <td><code style="font-size:11px">${r.callingstationid || '—'}</code></td>
        <td>${formatDate(r.acctstarttime)}</td>
        <td>${formatDuration(r.duration_seconds)}</td>
        <td>${formatBytes(r.acctinputoctets)}</td>
        <td>${formatBytes(r.acctoutputoctets)}</td>
        <td><button class="btn btn-danger btn-sm" onclick="disconnectSession(${r.radacctid}, this)">Putus</button></td>
      </tr>`).join('');
  } catch (e) {
    tbody.innerHTML = `<tr><td colspan="9" class="loading">${e.message}</td></tr>`;
  }
}

async function disconnectSession(id, btn) {
  if (!confirm('Putuskan sesi ini?')) return;
  btn.disabled = true;
  btn.textContent = '...';
  try {
    await api('DELETE', '/sessions/' + id);
    showToast('Sesi berhasil diputus');
    loadSessions();
  } catch (e) {
    showToast(e.message, 'error');
    btn.disabled = false;
    btn.textContent = 'Putus';
  }
}

// ── Users ─────────────────────────────────────────────────
async function loadUsers() {
  const tbody = $('tbody-users');
  tbody.innerHTML = '<tr><td colspan="4" class="loading">Memuat...</td></tr>';
  try {
    const rows = await api('GET', '/users');
    if (!rows.length) { tbody.innerHTML = '<tr><td colspan="4" class="loading">Belum ada user</td></tr>'; return; }
    tbody.innerHTML = rows.map(r => `
      <tr>
        <td><strong>${r.username}</strong></td>
        <td>${r.groupname ? `<span class="badge badge-info">${r.groupname}</span>` : '—'}</td>
        <td>${formatDate(r.last_login)}</td>
        <td><button class="btn btn-danger btn-sm" onclick="deleteUser('${r.username}', this)">Hapus</button></td>
      </tr>`).join('');
  } catch (e) {
    tbody.innerHTML = `<tr><td colspan="4" class="loading">${e.message}</td></tr>`;
  }
}

async function deleteUser(username, btn) {
  if (!confirm(`Hapus user "${username}"?`)) return;
  btn.disabled = true;
  try {
    await api('DELETE', '/users/' + username);
    showToast(`User ${username} dihapus`);
    loadUsers();
  } catch (e) {
    showToast(e.message, 'error');
    btn.disabled = false;
  }
}

async function submitAddUser(e) {
  e.preventDefault();
  const username  = $('user-username').value.trim();
  const password  = $('user-password').value;
  const groupname = $('user-group').value;
  try {
    await api('POST', '/users', { username, password, groupname: groupname || undefined });
    showToast(`User ${username} berhasil ditambahkan`);
    closeModal('modal-add-user');
    e.target.reset();
    loadUsers();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function loadGroupOptions() {
  try {
    const groups = await api('GET', '/users/groups');
    const sel = $('user-group');
    sel.innerHTML = '<option value="">— Tanpa Group —</option>' +
      groups.map(g => `<option value="${g.groupname}">${g.groupname}</option>`).join('');
  } catch {}
}

// ── NAS ───────────────────────────────────────────────────
async function loadNas() {
  const tbody = $('tbody-nas');
  tbody.innerHTML = '<tr><td colspan="7" class="loading">Memuat...</td></tr>';
  try {
    const rows = await api('GET', '/nas');
    if (!rows.length) { tbody.innerHTML = '<tr><td colspan="7" class="loading">Belum ada NAS</td></tr>'; return; }
    tbody.innerHTML = rows.map(r => `
      <tr>
        <td><code>${r.nasname}</code></td>
        <td>${r.shortname || '—'}</td>
        <td><span class="badge badge-info">${r.type}</span></td>
        <td><code style="font-size:11px">${r.secret}</code></td>
        <td>${r.description || '—'}</td>
        <td>${r.active_sessions > 0 ? `<span class="badge badge-success">${r.active_sessions}</span>` : '0'}</td>
        <td><button class="btn btn-danger btn-sm" onclick="deleteNas(${r.id}, this)">Hapus</button></td>
      </tr>`).join('');
  } catch (e) {
    tbody.innerHTML = `<tr><td colspan="7" class="loading">${e.message}</td></tr>`;
  }
}

async function deleteNas(id, btn) {
  if (!confirm('Hapus NAS ini?')) return;
  btn.disabled = true;
  try {
    await api('DELETE', '/nas/' + id);
    showToast('NAS berhasil dihapus');
    loadNas();
  } catch (e) {
    showToast(e.message, 'error');
    btn.disabled = false;
  }
}

async function submitAddNas(e) {
  e.preventDefault();
  const body = {
    nasname:     $('nas-nasname').value.trim(),
    shortname:   $('nas-shortname').value.trim() || undefined,
    type:        $('nas-type').value,
    secret:      $('nas-secret').value.trim(),
    description: $('nas-description').value.trim() || undefined,
  };
  try {
    await api('POST', '/nas', body);
    showToast(`NAS ${body.nasname} berhasil ditambahkan`);
    closeModal('modal-add-nas');
    e.target.reset();
    loadNas();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ── Logs ──────────────────────────────────────────────────
async function loadLogs() {
  const tbody = $('tbody-logs');
  tbody.innerHTML = '<tr><td colspan="4" class="loading">Memuat...</td></tr>';
  const reply = $('log-filter').value;
  try {
    const rows = await api('GET', '/logs?limit=100' + (reply ? '&reply=' + encodeURIComponent(reply) : ''));
    if (!rows.length) { tbody.innerHTML = '<tr><td colspan="4" class="loading">Tidak ada log</td></tr>'; return; }
    tbody.innerHTML = rows.map(r => `
      <tr>
        <td>${formatDate(r.authdate)}</td>
        <td><strong>${r.username}</strong></td>
        <td>${r.calledstationid || '—'}</td>
        <td>${r.callingstationid || '—'}</td>
        <td>${r.reply === 'Access-Accept'
          ? '<span class="badge badge-success">Accept</span>'
          : '<span class="badge badge-danger">Reject</span>'}</td>
      </tr>`).join('');
  } catch (e) {
    tbody.innerHTML = `<tr><td colspan="4" class="loading">${e.message}</td></tr>`;
  }
}

// ── Accounting ────────────────────────────────────────────
async function loadAccounting() {
  const username = $('acc-filter-user').value.trim();

  // Top users
  try {
    const top = await api('GET', '/accounting/top-users');
    const tbody = $('tbody-top-users');
    if (!top.length) { tbody.innerHTML = '<tr><td colspan="4" class="loading">Tidak ada data</td></tr>'; }
    else tbody.innerHTML = top.map((r, i) => `
      <tr>
        <td><span style="color:var(--text-muted);margin-right:8px">${i + 1}</span><strong>${r.username}</strong></td>
        <td>${formatBytes(r.total_download)}</td>
        <td>${formatBytes(r.total_upload)}</td>
        <td>${r.session_count}</td>
      </tr>`).join('');
  } catch {}

  // History
  const tbody = $('tbody-accounting');
  tbody.innerHTML = '<tr><td colspan="8" class="loading">Memuat...</td></tr>';
  try {
    const url = '/accounting?limit=50' + (username ? '&username=' + encodeURIComponent(username) : '');
    const rows = await api('GET', url);
    if (!rows.length) { tbody.innerHTML = '<tr><td colspan="8" class="loading">Tidak ada data</td></tr>'; return; }
    tbody.innerHTML = rows.map(r => `
      <tr>
        <td><strong>${r.username}</strong></td>
        <td>${r.nasipaddress}</td>
        <td>${formatDate(r.acctstarttime)}</td>
        <td>${formatDate(r.acctstoptime)}</td>
        <td>${formatDuration(r.acctsessiontime)}</td>
        <td>${formatBytes(r.acctinputoctets)}</td>
        <td>${formatBytes(r.acctoutputoctets)}</td>
        <td>${r.acctterminatecause
          ? `<span class="badge badge-info">${r.acctterminatecause}</span>`
          : (r.acctstoptime ? '—' : '<span class="badge badge-success">Aktif</span>')}</td>
      </tr>`).join('');
  } catch (e) {
    tbody.innerHTML = `<tr><td colspan="8" class="loading">${e.message}</td></tr>`;
  }
}

// ── Monitor ──────────────────────────────────────────────
let radiusLogSSE = null;
let pgSSE = null;

function initMonitorPage() {}

function setMonitorBtn(btnId, running) {
  const btn = $(btnId);
  btn.textContent = running ? '⏹ Stop' : '▶ Start';
  btn.className = running ? 'btn btn-sm btn-danger' : 'btn btn-sm btn-primary';
}

function setMonitorDot(dotId, running) {
  $(dotId).className = 'status-dot' + (running ? ' ok' : '');
}

function toggleRadiusLog() {
  if (radiusLogSSE) {
    radiusLogSSE.close(); radiusLogSSE = null;
    setMonitorBtn('btn-radius-log', false);
    setMonitorDot('radius-log-status', false);
    return;
  }
  radiusLogSSE = new EventSource('/api/monitor/radius-log');
  setMonitorBtn('btn-radius-log', true);
  setMonitorDot('radius-log-status', true);
  radiusLogSSE.onmessage = e => {
    const { line, reply } = JSON.parse(e.data);
    appendLog('radius-log-output', line, reply);
  };
  radiusLogSSE.onerror = () => setMonitorDot('radius-log-status', false);
}

function appendLog(outputId, line, reply) {
  const el = $(outputId);
  // Hapus pesan kosong jika ada
  if (el.firstChild && el.firstChild.classList && el.firstChild.classList.contains('log-empty')) {
    el.removeChild(el.firstChild);
  }
  const div = document.createElement('div');
  if (line.startsWith('[INFO]')) div.className = 'log-line-info';
  else if (line.startsWith('[ERR]')) div.className = 'log-line-err';
  else if (reply === 'Access-Accept') div.className = 'log-line-accept';
  else if (reply === 'Access-Reject') div.className = 'log-line-reject';
  div.textContent = line;
  div.classList.add('log-new');
  el.appendChild(div);
  // Batas maksimum 300 baris log
  while (el.children.length > 300) el.removeChild(el.firstChild);
  el.scrollTop = el.scrollHeight;
  // Hapus highlight setelah 1 detik
  setTimeout(() => div.classList.remove('log-new'), 1000);
  // Tampilkan jumlah log
  if (el.id === 'radius-log-output') {
    let counter = document.getElementById('radius-log-count');
    if (!counter) {
      counter = document.createElement('span');
      counter.id = 'radius-log-count';
      counter.style.cssText = 'float:right;font-size:11px;color:var(--text-muted);margin-top:-22px;margin-right:8px;';
      el.parentNode.insertBefore(counter, el);
    }
    counter.textContent = `Log: ${el.children.length}`;
  }
}

function clearLog(outputId) {
  const el = $(outputId);
  el.innerHTML = '';
  // Tampilkan pesan kosong jika Auth Live
  if (outputId === 'radius-log-output') {
    const empty = document.createElement('div');
    empty.className = 'log-empty';
    empty.style.cssText = 'color:var(--text-muted);text-align:center;margin:auto;font-size:13px;padding:32px 0;';
    empty.textContent = 'Belum ada log.';
    el.appendChild(empty);
  }
}

function togglePgMonitor() {
  if (pgSSE) {
    pgSSE.close(); pgSSE = null;
    setMonitorBtn('btn-pg', false);
    setMonitorDot('pg-status', false);
    $('tbody-pg-queries').innerHTML = '<tr><td colspan="5" class="loading">Klik Start untuk mulai monitoring</td></tr>';
    $('pg-last-update').textContent = '';
    return;
  }
  pgSSE = new EventSource('/api/monitor/pg-queries');
  setMonitorBtn('btn-pg', true);
  setMonitorDot('pg-status', true);
  pgSSE.onmessage = e => {
    const data = JSON.parse(e.data);
    if (data.error) {
      $('tbody-pg-queries').innerHTML = `<tr><td colspan="5" class="loading">${data.error}</td></tr>`;
      return;
    }
    $('pg-last-update').textContent = 'Update: ' + new Date(data.ts).toLocaleTimeString('id-ID');
    const tbody = $('tbody-pg-queries');
    if (!data.rows.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="loading" style="color:var(--success)">Tidak ada query aktif</td></tr>';
      return;
    }
    // Highlight query terlama
    let maxDur = 0;
    data.rows.forEach(r => { if (r.durasi_detik > maxDur) maxDur = r.durasi_detik; });
    tbody.innerHTML = data.rows.map(r => `
      <tr${r.durasi_detik === maxDur ? ' style="background:rgba(255,215,0,0.07)"' : ''}>
        <td><code>${r.pid}</code></td>
        <td><span class="badge ${r.state === 'active' ? 'badge-success' : 'badge-info'}">${r.state}</span></td>
        <td>${r.durasi_detik != null ? formatDuration(r.durasi_detik) : '—'}</td>
        <td>${r.client_addr || 'local'}</td>
        <td><code style="font-size:11px;white-space:pre-wrap;word-break:break-all">${r.query}</code></td>
      </tr>`).join('');
  };
  pgSSE.onerror = () => setMonitorDot('pg-status', false);
}

document.querySelectorAll('.nav-item').forEach(el => {
  el.addEventListener('click', () => {
    if (el.dataset.page !== 'monitor-auth') {
      if (radiusLogSSE) { radiusLogSSE.close(); radiusLogSSE = null; setMonitorBtn('btn-radius-log', false); setMonitorDot('radius-log-status', false); }
    }
    if (el.dataset.page !== 'monitor-pg') {
      if (pgSSE) { pgSSE.close(); pgSSE = null; setMonitorBtn('btn-pg', false); setMonitorDot('pg-status', false); }
    }
  });
});

// ── Modal ─────────────────────────────────────────────────
function openModal(id) {
  $(id).classList.add('open');
  if (id === 'modal-add-user') loadGroupOptions();
}
function closeModal(id) { $(id).classList.remove('open'); }
function closeModalOutside(e, id) { if (e.target === $(id)) closeModal(id); }

// ── Init ──────────────────────────────────────────────────
checkHealth();
loadDashboard();
setInterval(checkHealth, 30000);
