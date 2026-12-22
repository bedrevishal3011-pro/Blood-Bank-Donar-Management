/* ==========================================
   LifeDrop - admin console
   Login uses Supabase Auth (email + password). Data access is limited to
   signed-in users by the RLS policies in supabase-setup.sql.
========================================== */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const cfg = window.LIFEDROP_CONFIG || {};

  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[c]);
  }

  if (!window.supabase || !cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) {
    const err = $('login-error');
    if (err) err.textContent = 'Settings load झाल्या नाहीत (config.js / supabase-js तपासा).';
    return;
  }
  const db = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);

  let currentUserId = null;
  let flashTimer;

  function flash(message, ok) {
    const el = $('admin-msg');
    if (!el) return;
    el.textContent = message;
    el.className = 'text-sm font-bold mb-5 ' + (ok ? 'text-emerald-700' : 'text-rose-700');
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => { el.textContent = ''; }, 4000);
  }

  /* ---------- session ---------- */
  function applySession(session) {
    const user = session && session.user;
    if (!user) {
      currentUserId = null;
      $('dashboard-view').classList.add('hidden');
      $('login-view').classList.remove('hidden');
      return;
    }
    $('login-view').classList.add('hidden');
    $('dashboard-view').classList.remove('hidden');
    $('welcome-admin').textContent = user.email || 'Admin';
    if (currentUserId !== user.id) {
      currentUserId = user.id;
      loadAdminRequests();
      loadAdminDonors();
    }
  }

  $('admin-login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('admin-username').value.trim();
    const password = $('admin-password').value;
    const errEl = $('login-error');
    const btn = e.currentTarget.querySelector('[type="submit"]');
    errEl.textContent = '';
    btn.disabled = true;

    const { data, error } = await db.auth.signInWithPassword({ email, password });
    btn.disabled = false;

    if (error || !data || !data.session) {
      console.error('Supabase Login Error:', error);
      errEl.textContent = error ? error.message : 'Invalid email or password!';
      return;
    }
    $('admin-password').value = '';
    applySession(data.session);
  });

  async function adminLogout() {
    await db.auth.signOut();
    applySession(null);
  }
  window.adminLogout = adminLogout;

  /* ---------- donors ---------- */
  async function loadAdminDonors() {
    const tbody = $('admin-donors-body');
    const { data, error } = await db.from('donors').select('*').order('created_at', { ascending: false });
    if (error) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center py-6 text-rose-600">' + esc(error.message) + '</td></tr>';
      return;
    }
    $('adm-stat-donors').textContent = data.length;
    if (!data.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center py-6 text-slate-400">No donors registered yet.</td></tr>';
      return;
    }
    tbody.innerHTML = data.map((d) =>
      '<tr>' +
        '<td class="font-semibold">' + esc(d.full_name) + '</td>' +
        '<td><span class="bg-rose-100 text-rose-700 font-bold px-2.5 py-0.5 rounded-lg text-xs">' + esc(d.blood_group) + '</span></td>' +
        '<td>' + esc(d.city) + '</td>' +
        '<td>' + esc(d.mobile_number) + '</td>' +
        '<td>' + esc(d.age) + '</td>' +
        '<td class="text-right"><button type="button" data-del-donor="' + esc(d.id) + '" class="text-xs font-semibold text-rose-600 hover:underline">Delete</button></td>' +
      '</tr>'
    ).join('');
  }
  window.loadAdminDonors = loadAdminDonors;

  /* ---------- requests ---------- */
  const STATUSES = ['Pending', 'Approved', 'Completed', 'Cancelled'];

  async function loadAdminRequests() {
    const tbody = $('admin-requests-body');
    const { data, error } = await db.from('blood_requests').select('*').order('created_at', { ascending: false });
    if (error) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center py-6 text-rose-600">' + esc(error.message) + '</td></tr>';
      return;
    }
    $('adm-stat-requests').textContent = data.length;
    $('adm-stat-pending').textContent = data.filter((r) => String(r.status || '').toLowerCase() === 'pending').length;

    if (!data.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center py-6 text-slate-400">No blood requests yet.</td></tr>';
      return;
    }
    tbody.innerHTML = data.map((r) => {
      const current = STATUSES.find((s) => s.toLowerCase() === String(r.status || 'Pending').toLowerCase()) || 'Pending';
      const options = STATUSES.map((s) =>
        '<option value="' + s + '"' + (s === current ? ' selected' : '') + '>' + s + '</option>').join('');
      const extra = [r.hospital_name, r.message].filter(Boolean).map(esc).join(' • ');
      return '<tr>' +
        '<td><div class="font-semibold">' + esc(r.requester_name) + '</div>' +
          (extra ? '<div class="text-xs text-slate-400 mt-1">' + extra + '</div>' : '') + '</td>' +
        '<td><span class="bg-rose-100 text-rose-700 font-bold px-2.5 py-0.5 rounded-lg text-xs">' + esc(r.blood_group_needed) + '</span></td>' +
        '<td>' + esc(r.city) + '</td>' +
        '<td>' + esc(r.requester_phone) + '</td>' +
        '<td><select data-req-status="' + esc(r.id) + '" class="border border-slate-300 rounded-lg px-2 py-1 text-xs font-semibold">' + options + '</select></td>' +
        '<td class="text-right"><button type="button" data-del-req="' + esc(r.id) + '" class="text-xs font-semibold text-rose-600 hover:underline">Delete</button></td>' +
      '</tr>';
    }).join('');
  }
  window.loadAdminRequests = loadAdminRequests;

  /* ---------- actions (event delegation) ---------- */
  // RLS makes a blocked write return "no rows" instead of an error, so ask for the rows back.
  async function deleteRow(table, id, label, reload) {
    if (!confirm('Delete this ' + label + '?')) return;
    const { data, error } = await db.from(table).delete().eq('id', id).select('id');
    if (error) return flash('Delete failed: ' + error.message, false);
    if (!data || !data.length) return flash('Nothing was deleted (permission denied?).', false);
    flash(label + ' deleted.', true);
    reload();
  }

  document.addEventListener('click', (e) => {
    const d = e.target.closest('[data-del-donor]');
    const r = e.target.closest('[data-del-req]');
    if (d) deleteRow('donors', d.dataset.delDonor, 'donor', loadAdminDonors);
    if (r) deleteRow('blood_requests', r.dataset.delReq, 'request', loadAdminRequests);
  });

  document.addEventListener('change', async (e) => {
    const sel = e.target.closest('[data-req-status]');
    if (!sel) return;
    const { data, error } = await db.from('blood_requests')
      .update({ status: sel.value }).eq('id', sel.dataset.reqStatus).select('id');
    if (error) flash('Update failed: ' + error.message, false);
    else if (!data || !data.length) flash('Status was not changed (permission denied?).', false);
    else flash('Status updated.', true);
    loadAdminRequests();
  });

  /* ---------- start ---------- */
  db.auth.getSession().then(({ data }) => applySession(data && data.session));
  db.auth.onAuthStateChange((_event, session) => applySession(session));
})();
