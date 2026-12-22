
/* ==========================================
   LifeDrop - Blood Bank & Donor Management
   Supabase Connected Version
========================================== */

'use strict';

const SUPABASE_URL = "https://itiaowndqjxkjmtutngx.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXMiLCJyZWYiOiJpdGlhb3duZHFqeGtqbXR1dG5neCIsInJvbGUiOiJhbm9uIiwiaWF0IjoxNzk3NjcxNDQzLCJleHAiOjIxMTMyNDI0NDN9.wvng0kYHT0KOoSBOAEVe2dtX-9j-wHnXlwtd3a_GtEs";

/* Supabase connection */
if (!window.supabase) {
  console.error("Supabase CDN load झाले नाही.");
  alert("Database connection load झाले नाही. Page refresh करा.");
  throw new Error("Supabase library missing");
}

const db = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

/* Helper functions */
function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[c]);
}

function digits(value) {
  return String(value || '').replace(/\D/g, '');
}

function titleCaseName(value) {
  return String(value || '').trim().toLowerCase()
    .replace(/(^|\s)([a-z])/g, (m, a, b) => a + b.toUpperCase());
}

function showMessage(element, message, success) {
  if (!element) return;
  element.className = 'status-message ' +
    (success ? 'text-emerald-700' : 'text-rose-700');
  element.textContent = message;
  element.classList.remove('hidden');
}

function toast(message) {
  if (typeof window.showLifeDropToast === 'function') {
    window.showLifeDropToast(message);
  } else {
    console.log(message);
  }
}

function setBusy(button, busy, label) {
  if (!button) return;
  if (busy) {
    button.dataset.oldText = button.textContent;
    button.disabled = true;
    button.textContent = label;
  } else {
    button.disabled = false;
    button.textContent = button.dataset.oldText || label;
  }
}

/* ==========================================
   LOAD BLOOD GROUPS
========================================== */

async function loadBloodGroups() {
  const { data, error } = await db
    .from('blood_groups')
    .select('group_name')
    .order('group_name');

  if (error) {
    console.error('Blood Groups Error:', error);
    toast('रक्तगट लोड झाले नाहीत.');
    return;
  }

  ['filter-group', 'donor-blood-group', 'req-blood-group']
    .forEach(id => {
      const select = document.getElementById(id);
      if (!select) return;

      const firstOption = select.options[0]?.cloneNode(true);
      select.replaceChildren();

      if (firstOption) select.appendChild(firstOption);

      (data || []).forEach(row => {
        const option = document.createElement('option');
        option.value = row.group_name;
        option.textContent = row.group_name;
        select.appendChild(option);
      });
    });

  const stat = document.getElementById('stat-groups');
  if (stat) stat.textContent = (data || []).length;
}

/* ==========================================
   LOAD DONORS
========================================== */

async function loadDonors() {
  const grid = document.getElementById('donors-grid');
  if (!grid) return;

  const group = document.getElementById('filter-group')?.value || '';
  const city = document.getElementById('filter-city')?.value.trim() || '';

  grid.innerHTML = `
    <div class="col-span-full text-center py-12">
      🩸 रक्तदात्यांची माहिती शोधत आहोत...
    </div>`;

  let query = db
    .from('donors')
    .select('*')
    .eq('is_available', true)
    .order('created_at', { ascending: false });

  if (group) query = query.eq('blood_group', group);
  if (city) query = query.ilike('city', `%${city}%`);

  const { data, error } = await query;

  if (error) {
    console.error('Donors Error:', error);
    grid.innerHTML = `
      <div class="col-span-full text-center py-10 text-rose-700">
        रक्तदात्यांची माहिती मिळवताना अडचण आली.<br>
        <small>${escapeHTML(error.message)}</small>
      </div>`;
    return;
  }

  const donors = data || [];
  const stat = document.getElementById('stat-donors');
  if (stat) stat.textContent = donors.length;

  if (!donors.length) {
    grid.innerHTML = `
      <div class="col-span-full text-center p-10 rounded-3xl bg-white border">
        <div class="text-5xl mb-4">🔎</div>
        <h3 class="text-xl font-bold">सध्या रक्तदाता उपलब्ध नाही</h3>
        <p class="text-slate-500 mt-2">
          दुसरा रक्तगट किंवा शहर निवडून पाहा.
        </p>
        <button onclick="openRequestModal()" class="btn btn-primary mt-5">
          🚨 रक्ताची विनंती करा
        </button>
      </div>`;
    return;
  }

  grid.innerHTML = donors.map(d => {
    const name = escapeHTML(titleCaseName(d.full_name));
    const cityName = escapeHTML(d.city);
    const blood = escapeHTML(d.blood_group);
    const age = d.age == null ? 'माहिती नाही' : escapeHTML(d.age);
    const phone = digits(d.mobile_number);
    const validPhone = /^\d{10}$/.test(phone);
    const whatsapp = '91' + phone;

    const donated = d.last_donated_at || d.last_donated_date;
    const donatedText = donated
      ? new Date(donated).toLocaleDateString('mr-IN')
      : 'माहिती उपलब्ध नाही';

    const shareText = encodeURIComponent(
      `LifeDrop रक्तदाता माहिती\nनाव: ${d.full_name || ''}\nरक्तगट: ${d.blood_group || ''}\nशहर: ${d.city || ''}\nमोबाईल: ${phone}`
    );

    return `
      <article class="donor-card">
        <div class="flex justify-between items-start gap-3 mb-5">
          <div>
            <div class="w-11 h-11 rounded-2xl bg-rose-50 grid place-items-center text-xl mb-3">👤</div>
            <h3 class="font-extrabold text-lg">${name}</h3>
            <p class="text-sm text-slate-500">${cityName}</p>
          </div>
          <div class="blood-badge">${blood}</div>
        </div>

        <div class="rounded-2xl bg-rose-50 p-4 space-y-3 mb-5 text-sm">
          <div class="flex justify-between">
            <span>वय</span><b>${age}</b>
          </div>
          <div class="flex justify-between">
            <span>स्थिती</span>
            <b class="text-emerald-700">● उपलब्ध</b>
          </div>
          <div class="flex justify-between gap-2">
            <span>शेवटचे रक्तदान</span>
            <b class="text-right">${escapeHTML(donatedText)}</b>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-2">
          ${
            validPhone
              ? `<a href="tel:${phone}" class="btn btn-primary text-sm">☎ कॉल करा</a>
                 <a href="https://wa.me/${whatsapp}" target="_blank" rel="noopener noreferrer" class="btn bg-emerald-600 text-white text-sm">WhatsApp</a>
                 <button type="button" data-copy="${phone}" class="btn btn-light text-sm col-span-2">▣ नंबर कॉपी करा</button>`
              : `<span class="col-span-2 text-center text-slate-500">मोबाईल नंबर उपलब्ध नाही</span>`
          }
          <button type="button" data-share="${shareText}" class="btn btn-light text-sm col-span-2">↗ शेअर करा</button>
        </div>
      </article>`;
  }).join('');

  grid.querySelectorAll('[data-copy]').forEach(button => {
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(button.dataset.copy);
        toast('मोबाईल नंबर कॉपी झाला.');
      } catch {
        toast('नंबर कॉपी करता आला नाही.');
      }
    });
  });

  grid.querySelectorAll('[data-share]').forEach(button => {
    button.addEventListener('click', async () => {
      const text = decodeURIComponent(button.dataset.share);
      try {
        if (navigator.share) {
          await navigator.share({ title: 'LifeDrop रक्तदाता', text });
        } else {
          await navigator.clipboard.writeText(text);
          toast('शेअर माहिती कॉपी झाली.');
        }
      } catch (error) {
        if (error.name !== 'AbortError') toast('शेअर करता आले नाही.');
      }
    });
  });
}

/* ==========================================
   LOAD STATISTICS
========================================== */

async function loadStats() {
  const { count, error } = await db
    .from('blood_requests')
    .select('*', { count: 'exact', head: true });

  if (error) {
    console.error('Stats Error:', error);
    return;
  }

  const stat = document.getElementById('stat-requests');
  if (stat) stat.textContent = count || 0;
}

/* ==========================================
   DONOR REGISTRATION
========================================== */

async function handleDonorSubmit(event) {
  event.preventDefault();

  const form = event.currentTarget;
  const msg = document.getElementById('donor-msg');
  const button = form.querySelector('[type="submit"]');

  if (!form.reportValidity()) return;

  const fd = Object.fromEntries(new FormData(form).entries());

  fd.full_name = String(fd.full_name || '').trim();
  fd.age = Number(fd.age);
  fd.mobile_number = digits(fd.mobile_number);

  if (fd.age < 18 || fd.age > 65) {
    showMessage(msg, 'वय १८ ते ६५ वर्षांच्या दरम्यान असावे.', false);
    return;
  }

  if (!/^\d{10}$/.test(fd.mobile_number)) {
    showMessage(msg, '१० अंकी मोबाईल नंबर भरा.', false);
    return;
  }

  if (!fd.email) delete fd.email;
  if (!fd.address) delete fd.address;

  setBusy(button, true, 'नोंदणी होत आहे...');

  const { error } = await db.from('donors').insert([fd]);

  if (error) {
    console.error('Registration Error:', error);
    showMessage(msg, 'नोंदणी अयशस्वी: ' + error.message, false);
    toast('नोंदणी पूर्ण झाली नाही.');
  } else {
    showMessage(msg, '❤️ तुमची रक्तदाता नोंदणी यशस्वी झाली!', true);
    toast('रक्तदाता नोंदणी यशस्वी झाली!');
    form.reset();
    await loadDonors();
  }

  setBusy(button, false, '❤️ रक्तदाता म्हणून नोंदणी करा');
}

/* ==========================================
   REQUEST MODAL
========================================== */

function openRequestModal() {
  const modal = document.getElementById('request-modal');
  if (!modal) return;

  modal.classList.remove('hidden');
  modal.classList.add('flex');
  document.body.style.overflow = 'hidden';
}

function closeRequestModal() {
  const modal = document.getElementById('request-modal');
  if (!modal) return;

  modal.classList.add('hidden');
  modal.classList.remove('flex');
  document.body.style.overflow = '';
}

window.openRequestModal = openRequestModal;
window.closeRequestModal = closeRequestModal;
window.loadDonors = loadDonors;

/* ==========================================
   BLOOD REQUEST SUBMISSION
========================================== */

async function handleRequestSubmit(event) {
  event.preventDefault();

  const form = event.currentTarget;
  const msg = document.getElementById('req-msg');
  const button = form.querySelector('[type="submit"]');

  if (!form.reportValidity()) return;

  const fd = Object.fromEntries(new FormData(form).entries());

  fd.requester_name = String(fd.requester_name || '').trim();
  fd.requester_phone = digits(fd.requester_phone);
  fd.status = 'pending';

  if (!/^\d{10}$/.test(fd.requester_phone)) {
    showMessage(msg, '१० अंकी मोबाईल नंबर भरा.', false);
    return;
  }

  if (!fd.hospital_name) delete fd.hospital_name;
  if (!fd.message) delete fd.message;

  setBusy(button, true, 'विनंती सबमिट होत आहे...');

  const { error } = await db.from('blood_requests').insert([fd]);

  if (error) {
    console.error('Request Error:', error);
    showMessage(msg, 'विनंती अयशस्वी: ' + error.message, false);
    setBusy(button, false, 'रक्ताची विनंती सबमिट करा');
  } else {
    showMessage(msg, '❤️ तुमची रक्तविनंती नोंदवली आहे!', true);
    toast('रक्तविनंती यशस्वीरीत्या नोंदवली!');
    form.reset();
    await loadStats();

    setTimeout(() => {
      closeRequestModal();
      msg.classList.add('hidden');
      setBusy(button, false, 'रक्ताची विनंती सबमिट करा');
    }, 1500);
  }
}

/* ==========================================
   START APPLICATION
========================================== */

async function initializeLifeDrop() {
  console.log('LifeDrop app.js loaded successfully.');

  const donorForm = document.getElementById('donor-form');
  const requestForm = document.getElementById('request-form');

  if (donorForm) {
    donorForm.addEventListener('submit', handleDonorSubmit);
  }

  if (requestForm) {
    requestForm.addEventListener('submit', handleRequestSubmit);
  }

  try {
    await loadBloodGroups();
    await Promise.all([
      loadDonors(),
      loadStats()
    ]);
    console.log('LifeDrop initialized successfully.');
  } catch (error) {
    console.error('LifeDrop initialization error:', error);
    toast('वेबसाइट सुरू करताना अडचण आली.');
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeLifeDrop);
} else {
  initializeLifeDrop();
}
