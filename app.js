/* ==========================================
   LifeDrop - public site (Supabase)
   Needs: supabase-js, config.js (window.LIFEDROP_CONFIG)
========================================== */
(function () {
  'use strict';

  const DEFAULT_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

  /* ---------- helpers ---------- */
  const $ = (id) => document.getElementById(id);

  function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[c]);
  }

  function digits(value) {
    return String(value || '').replace(/\D/g, '');
  }

  // "+91 98765 43210", "09876543210", "9876543210" -> "9876543210"
  function normalizePhone(value) {
    let d = digits(value);
    if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
    if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
    return d;
  }

  function titleCaseName(value) {
    return String(value || '').trim().toLowerCase()
      .replace(/(^|\s)([a-z])/g, (m, a, b) => a + b.toUpperCase());
  }

  function showMessage(el, message, success) {
    if (!el) return;
    el.className = 'status-message ' + (success ? 'text-emerald-700' : 'text-rose-700');
    el.textContent = message;
  }

  let toastTimer;
  function toast(message) {
    let el = $('toast');
    if (!el) { console.log(message); return; }
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
  }

  function setBusy(button, busy, label) {
    if (!button) return;
    if (busy) {
      if (!button.dataset.orig) button.dataset.orig = button.innerHTML;
      button.disabled = true;
      button.textContent = label;
    } else {
      button.disabled = false;
      if (button.dataset.orig) { button.innerHTML = button.dataset.orig; delete button.dataset.orig; }
    }
  }

  /* ---------- request modal (global: used by inline onclick) ---------- */
  function openRequestModal() {
    const modal = $('request-modal');
    if (!modal) return;
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    document.body.style.overflow = 'hidden';
    const first = modal.querySelector('input');
    if (first) setTimeout(() => first.focus(), 80);
  }

  function closeRequestModal() {
    const modal = $('request-modal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    document.body.style.overflow = '';
  }

  window.openRequestModal = openRequestModal;
  window.closeRequestModal = closeRequestModal;

  /* ---------- Supabase client ---------- */
  const cfg = window.LIFEDROP_CONFIG || {};
  if (!window.supabase || !cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) {
    console.error('LifeDrop: supabase-js किंवा config.js लोड झाले नाही.');
    document.addEventListener('DOMContentLoaded', () => {
      const grid = $('donors-grid');
      if (grid) grid.innerHTML =
        '<div class="col-span-full text-center py-10 text-rose-700 font-bold">साइट सेटिंग्ज लोड झाल्या नाहीत. (config.js तपासा)</div>';
    });
    return;
  }
  const db = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);

  /* ==========================================
     BLOOD GROUPS
  ========================================== */
  async function loadBloodGroups() {
    let groups = [];
    const { data, error } = await db.from('blood_groups').select('group_name').order('group_name');
    if (error) console.error('Blood Groups Error:', error);
    groups = (data || []).map((r) => r.group_name).filter(Boolean);
    if (!groups.length) groups = DEFAULT_GROUPS.slice(); // safe fallback

    ['filter-group', 'donor-blood-group', 'req-blood-group'].forEach((id) => {
      const select = $(id);
      if (!select) return;
      const first = select.options[0] ? select.options[0].cloneNode(true) : null;
      select.replaceChildren();
      if (first) select.appendChild(first);
      groups.forEach((g) => {
        const o = document.createElement('option');
        o.value = g;
        o.textContent = g;
        select.appendChild(o);
      });
    });

    const stat = $('stat-groups');
    if (stat) stat.textContent = groups.length;
  }

  /* ==========================================
     DONORS LIST
  ========================================== */
  let donorToken = 0;      // ignore out-of-date responses while typing
  let shownDonors = [];

  async function loadDonors() {
    const grid = $('donors-grid');
    if (!grid) return;
    const my = ++donorToken;

    const group = ($('filter-group') && $('filter-group').value) || '';
    const city = (($('filter-city') && $('filter-city').value) || '').trim().replace(/[%_\\]/g, ' ');

    grid.innerHTML = '<div class="col-span-full text-center py-12 soft-card rounded-2xl">🩸 रक्तदात्यांची माहिती शोधत आहोत...</div>';

    let query = db
      .from('donors')
      .select('id, full_name, blood_group, age, city, mobile_number, last_donated_at')
      .eq('is_available', true)
      .order('created_at', { ascending: false })
      .limit(200);

    if (group) query = query.eq('blood_group', group);
    if (city) query = query.ilike('city', '%' + city + '%');

    const { data, error } = await query;
    if (my !== donorToken) return;

    if (error) {
      console.error('Donors Error:', error);
      grid.innerHTML = '<div class="col-span-full text-center py-10 text-rose-700">रक्तदात्यांची माहिती मिळवताना अडचण आली.<br><small>' +
        escapeHTML(error.message) + '</small></div>';
      return;
    }

    shownDonors = data || [];

    if (!shownDonors.length) {
      grid.innerHTML =
        '<div class="col-span-full text-center p-10 rounded-3xl bg-white border border-rose-100">' +
        '<div class="text-5xl mb-4">🔎</div>' +
        '<h3 class="text-xl font-bold">सध्या रक्तदाता उपलब्ध नाही</h3>' +
        '<p class="text-slate-500 mt-2">दुसरा रक्तगट किंवा शहर निवडून पाहा.</p>' +
        '<button type="button" onclick="openRequestModal()" class="btn btn-primary mt-5">🚨 रक्ताची विनंती करा</button></div>';
      return;
    }

    grid.innerHTML = shownDonors.map((d, i) => {
      const name = escapeHTML(titleCaseName(d.full_name));
      const cityName = escapeHTML(d.city);
      const blood = escapeHTML(d.blood_group);
      const age = d.age == null ? 'माहिती नाही' : escapeHTML(d.age);
      const phone = normalizePhone(d.mobile_number);
      const validPhone = /^\d{10}$/.test(phone);
      const donatedText = d.last_donated_at
        ? new Date(d.last_donated_at).toLocaleDateString('mr-IN')
        : 'माहिती उपलब्ध नाही';

      const actions = validPhone
        ? '<a href="tel:+91' + phone + '" class="btn btn-primary text-sm">☎ कॉल करा</a>' +
          '<a href="https://wa.me/91' + phone + '" target="_blank" rel="noopener noreferrer" class="btn btn-wa text-sm">WhatsApp</a>' +
          '<button type="button" data-copy="' + i + '" class="btn btn-light text-sm col-span-2">▣ नंबर कॉपी करा</button>'
        : '<span class="col-span-2 text-center text-slate-500 text-sm">मोबाईल नंबर उपलब्ध नाही</span>';

      return '<article class="donor-card">' +
        '<div class="flex justify-between items-start gap-3 mb-5">' +
          '<div><div class="w-11 h-11 rounded-2xl bg-rose-50 grid place-items-center text-xl mb-3">👤</div>' +
          '<h3 class="font-extrabold text-lg">' + name + '</h3>' +
          '<p class="text-sm text-slate-500">' + cityName + '</p></div>' +
          '<div class="blood-badge">' + blood + '</div>' +
        '</div>' +
        '<div class="rounded-2xl bg-rose-50 p-4 space-y-3 mb-5 text-sm">' +
          '<div class="flex justify-between"><span>वय</span><b>' + age + '</b></div>' +
          '<div class="flex justify-between"><span>स्थिती</span><b class="text-emerald-700">● उपलब्ध</b></div>' +
          '<div class="flex justify-between gap-2"><span>शेवटचे रक्तदान</span><b class="text-right">' + escapeHTML(donatedText) + '</b></div>' +
        '</div>' +
        '<div class="grid grid-cols-2 gap-2">' + actions +
          '<button type="button" data-share="' + i + '" class="btn btn-light text-sm col-span-2">↗ शेअर करा</button>' +
        '</div></article>';
    }).join('');
  }

  // one delegated handler (no per-card listeners, no data in attributes)
  function onGridClick(e) {
    const copyBtn = e.target.closest('[data-copy]');
    const shareBtn = e.target.closest('[data-share]');
    if (copyBtn) {
      const d = shownDonors[Number(copyBtn.dataset.copy)];
      if (!d) return;
      navigator.clipboard.writeText(normalizePhone(d.mobile_number))
        .then(() => toast('मोबाईल नंबर कॉपी झाला.'))
        .catch(() => toast('नंबर कॉपी करता आला नाही.'));
    } else if (shareBtn) {
      const d = shownDonors[Number(shareBtn.dataset.share)];
      if (!d) return;
      const text = 'LifeDrop रक्तदाता माहिती\nनाव: ' + (d.full_name || '') +
        '\nरक्तगट: ' + (d.blood_group || '') + '\nशहर: ' + (d.city || '') +
        '\nमोबाईल: ' + normalizePhone(d.mobile_number);
      if (navigator.share) {
        navigator.share({ title: 'LifeDrop रक्तदाता', text }).catch((err) => {
          if (err && err.name !== 'AbortError') toast('शेअर करता आले नाही.');
        });
      } else {
        navigator.clipboard.writeText(text)
          .then(() => toast('शेअर माहिती कॉपी झाली.'))
          .catch(() => toast('शेअर करता आले नाही.'));
      }
    }
  }

  let debounceTimer;
  window.loadDonors = loadDonors;
  window.debouncedLoadDonors = function () {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(loadDonors, 350);
  };

  /* ==========================================
     STATS (always totals, independent of filters)
  ========================================== */
  async function loadStats() {
    const [donors, requests] = await Promise.all([
      db.from('donors').select('id', { count: 'exact', head: true }).eq('is_available', true),
      db.rpc('request_count')
    ]);
    if (donors.error) console.error('Stats (donors):', donors.error);
    else if ($('stat-donors')) $('stat-donors').textContent = donors.count || 0;

    if (requests.error) console.error('Stats (requests):', requests.error);
    else if ($('stat-requests')) $('stat-requests').textContent = requests.data || 0;
  }

  /* ==========================================
     DONOR REGISTRATION
  ========================================== */
  async function handleDonorSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const msg = $('donor-msg');
    const button = form.querySelector('[type="submit"]');
    if (!form.reportValidity()) return;

    const f = new FormData(form);
    const payload = {
      full_name: String(f.get('full_name') || '').trim(),
      blood_group: String(f.get('blood_group') || ''),
      age: Number(f.get('age')),
      gender: String(f.get('gender') || ''),
      city: String(f.get('city') || '').trim(),
      mobile_number: normalizePhone(f.get('mobile_number'))
    };
    const address = String(f.get('address') || '').trim();
    if (address) payload.address = address;

    if (!payload.full_name || !payload.city) {
      showMessage(msg, 'नाव आणि शहर भरा.', false);
      return;
    }
    if (!(payload.age >= 18 && payload.age <= 65)) {
      showMessage(msg, 'वय १८ ते ६५ वर्षांच्या दरम्यान असावे.', false);
      return;
    }
    if (!/^\d{10}$/.test(payload.mobile_number)) {
      showMessage(msg, '१० अंकी मोबाईल नंबर भरा.', false);
      return;
    }

    setBusy(button, true, 'नोंदणी होत आहे...');
    const { error } = await db.from('donors').insert([payload]);
    setBusy(button, false);

    if (error) {
      console.error('Registration Error:', error);
      showMessage(msg, 'नोंदणी अयशस्वी: ' + error.message, false);
      toast('नोंदणी पूर्ण झाली नाही.');
      return;
    }
    showMessage(msg, '❤️ तुमची रक्तदाता नोंदणी यशस्वी झाली!', true);
    toast('रक्तदाता नोंदणी यशस्वी झाली!');
    form.reset();
    loadDonors();
    loadStats();
  }

  /* ==========================================
     BLOOD REQUEST
  ========================================== */
  async function handleRequestSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const msg = $('req-msg');
    const button = form.querySelector('[type="submit"]');
    if (!form.reportValidity()) return;

    const f = new FormData(form);
    const payload = {
      requester_name: String(f.get('requester_name') || '').trim(),
      blood_group_needed: String(f.get('blood_group_needed') || ''),
      city: String(f.get('city') || '').trim(),
      requester_phone: normalizePhone(f.get('requester_phone')),
      status: 'Pending'
    };
    const hospital = String(f.get('hospital_name') || '').trim();
    const message = String(f.get('message') || '').trim();
    if (hospital) payload.hospital_name = hospital;
    if (message) payload.message = message;

    if (!/^\d{10}$/.test(payload.requester_phone)) {
      showMessage(msg, '१० अंकी मोबाईल नंबर भरा.', false);
      return;
    }

    setBusy(button, true, 'विनंती सबमिट होत आहे...');
    const { error } = await db.from('blood_requests').insert([payload]);
    setBusy(button, false);

    if (error) {
      console.error('Request Error:', error);
      showMessage(msg, 'विनंती अयशस्वी: ' + error.message, false);
      return;
    }
    showMessage(msg, '❤️ तुमची रक्तविनंती नोंदवली आहे!', true);
    toast('रक्तविनंती यशस्वीरीत्या नोंदवली!');
    form.reset();
    loadStats();
    setTimeout(() => {
      closeRequestModal();
      if (msg) { msg.textContent = ''; msg.className = 'status-message'; }
    }, 1600);
  }

  /* ==========================================
     START
  ========================================== */
  async function init() {
    const donorForm = $('donor-form');
    const requestForm = $('request-form');
    const grid = $('donors-grid');
    if (donorForm) donorForm.addEventListener('submit', handleDonorSubmit);
    if (requestForm) requestForm.addEventListener('submit', handleRequestSubmit);
    if (grid) grid.addEventListener('click', onGridClick);

    try {
      await loadBloodGroups();
      await Promise.all([loadDonors(), loadStats()]);
    } catch (error) {
      console.error('LifeDrop initialization error:', error);
      toast('वेबसाइट सुरू करताना अडचण आली.');
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
