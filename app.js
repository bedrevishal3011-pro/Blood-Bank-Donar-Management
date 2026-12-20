
/* ==========================================
   LIFEDROP - BLOOD DONOR MANAGEMENT
   Supabase Backend - Existing schema preserved
========================================== */

'use strict';

// Supabase credentials
const SUPABASE_URL = "https://itiaowndqjxkjmtutngx.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Iml0aWFvd25kcWp4a2ptdHV0bmd4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc2NzE0NDMsImV4cCI6MjExMzI0NzQ0M30.wvng0kYHT0KOoSBOAEVe2dtX-9j-wHnXlwtd3a_GtEs";

const db = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

// HTML escape for database values
function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);
}

// Mobile number formatting
function getPhoneNumber(value) {
  return String(value || '').replace(/\D/g, '');
}

function getWhatsAppNumber(value) {
  let number = getPhoneNumber(value);

  if (number.length === 10) {
    number = '91' + number;
  }

  return number;
}

// ==========================================
// LOAD BLOOD GROUPS
// ==========================================

async function loadBloodGroups() {
  const { data, error } = await db
    .from("blood_groups")
    .select("group_name")
    .order("group_name");

  if (error || !data) {
    console.error("Blood groups error:", error);
    return;
  }

  const selects = [
    "filter-group",
    "donor-blood-group",
    "req-blood-group"
  ];

  selects.forEach(id => {
    const el = document.getElementById(id);

    if (!el) return;

    // Keep existing first option
    el.querySelectorAll('option:not(:first-child)')
      .forEach(option => option.remove());

    data.forEach(bg => {
      const opt = document.createElement("option");

      opt.value = bg.group_name;
      opt.textContent = bg.group_name;

      el.appendChild(opt);
    });
  });

  const groupStat = document.getElementById("stat-groups");

  if (groupStat) {
    groupStat.textContent = data.length;
  }
}

// ==========================================
// LOAD AVAILABLE DONORS
// ==========================================

async function loadDonors() {

  const grid = document.getElementById("donors-grid");

  if (!grid) return;

  const group = document.getElementById("filter-group").value;
  const city = document.getElementById("filter-city").value.trim();

  grid.innerHTML = `
    <div class="col-span-full text-center py-14">
      <div class="text-4xl animate-pulse mb-3">🩸</div>
      <p class="text-rose-600 font-bold">
        रक्तदात्यांची माहिती शोधत आहोत...
      </p>
    </div>
  `;

  let query = db
    .from("donors")
    .select("*")
    .eq("is_available", true)
    .order("created_at", { ascending: false });

  if (group) {
    query = query.eq("blood_group", group);
  }

  if (city) {
    query = query.ilike("city", `%${city}%`);
  }

  const { data, error } = await query;

  if (error) {
    console.error(error);

    grid.innerHTML = `
      <div class="col-span-full text-center py-12">
        <div class="text-4xl mb-3">⚠️</div>
        <p class="text-rose-600 font-bold">
          माहिती मिळवताना अडचण आली.
        </p>
        <p class="text-slate-500 text-sm mt-2">
          ${escapeHTML(error.message)}
        </p>
      </div>
    `;

    return;
  }

  const stat = document.getElementById("stat-donors");

  if (stat) {
    stat.textContent = data.length;
  }

  if (!data || data.length === 0) {

    grid.innerHTML = `
      <div class="col-span-full text-center py-16">
        <div class="text-5xl mb-4">🔎</div>
        <h3 class="text-xl font-bold text-slate-700">
          रक्तदाता सापडले नाहीत
        </h3>
        <p class="text-slate-500 mt-2">
          दुसरा रक्तगट किंवा शहर निवडून पाहा.
        </p>
      </div>
    `;

    return;
  }

  grid.innerHTML = data.map(d => {

    const name = escapeHTML(d.full_name);
    const cityName = escapeHTML(d.city);
    const age = escapeHTML(d.age);
    const gender = escapeHTML(
      d.gender === 'Male' ? 'पुरुष' :
      d.gender === 'Female' ? 'महिला' :
      d.gender
    );
    const bloodGroup = escapeHTML(d.blood_group);
    const address = escapeHTML(d.address);

    const phone = getPhoneNumber(d.mobile_number);
    const whatsapp = getWhatsAppNumber(d.mobile_number);

    const safePhone = /^\d{10,13}$/.test(phone)
      ? phone
      : '';

    const safeWhatsApp = /^\d{12}$/.test(whatsapp)
      ? whatsapp
      : '';

    return `
      <article class="donor-card reveal">

        <div class="flex justify-between items-start mb-5">

          <div class="flex gap-3 items-center">

            <div class="w-12 h-12 rounded-2xl
              bg-gradient-to-br from-rose-100 to-pink-200
              flex items-center justify-center text-2xl">
              👤
            </div>

            <div>
              <h3 class="font-extrabold text-lg text-slate-900">
                ${name}
              </h3>

              <p class="text-xs text-slate-500 mt-1">
                <span class="inline-block w-2 h-2 rounded-full bg-emerald-500 mr-1"></span>
                उपलब्ध रक्तदाता
              </p>
            </div>

          </div>

          <span class="blood-badge px-3 py-2 rounded-xl font-extrabold text-sm">
            ${bloodGroup}
          </span>

        </div>

        <div class="bg-rose-50/70 rounded-2xl p-4 space-y-3 mb-5">

          <div class="flex justify-between text-sm">
            <span class="text-slate-500">📍 शहर</span>
            <span class="font-bold text-slate-800">${cityName}</span>
          </div>

          <div class="flex justify-between text-sm">
            <span class="text-slate-500">🎂 वय</span>
            <span class="font-bold text-slate-800">${age} वर्षे</span>
          </div>

          <div class="flex justify-between text-sm">
            <span class="text-slate-500">👤 लिंग</span>
            <span class="font-bold text-slate-800">${gender}</span>
          </div>

          ${
            address
            ? `
              <div class="border-t border-rose-100 pt-3 text-sm">
                <span class="text-slate-500">पत्ता:</span>
                <p class="font-medium text-slate-700 mt-1">
                  ${address}
                </p>
              </div>
            `
            : ''
          }

        </div>

        <div class="grid grid-cols-2 gap-3">

          ${
            safePhone
            ? `
              <a href="tel:${safePhone}"
                class="text-center bg-slate-900 hover:bg-slate-700
                text-white py-3 rounded-xl text-sm font-bold transition">
                ☎ कॉल करा
              </a>
            `
            : `
              <span class="text-center bg-slate-200 text-slate-500 py-3 rounded-xl text-sm font-bold">
                नंबर उपलब्ध नाही
              </span>
            `
          }

          ${
            safeWhatsApp
            ? `
              <a href="https://wa.me/${safeWhatsApp}"
                target="_blank"
                rel="noopener noreferrer"
                class="text-center bg-emerald-600 hover:bg-emerald-700
                text-white py-3 rounded-xl text-sm font-bold transition">
                WhatsApp
              </a>
            `
            : `
              <span class="text-center bg-slate-200 text-slate-500 py-3 rounded-xl text-sm font-bold">
                WhatsApp उपलब्ध नाही
              </span>
            `
          }

        </div>

      </article>
    `;

  }).join("");

  // Activate animations on dynamically loaded cards
  if (window.observeReveal) {
    window.observeReveal();
  }
}

// ==========================================
// LOAD STATISTICS
// ==========================================

async function loadStats() {

  const { count, error } = await db
    .from("blood_requests")
    .select("*", {
      count: "exact",
      head: true
    });

  if (error) {
    console.error("Statistics error:", error);
    return;
  }

  const requestStat = document.getElementById("stat-requests");

  if (requestStat) {
    requestStat.textContent = count || 0;
  }
}

// ==========================================
// REGISTER NEW DONOR
// ==========================================

document.getElementById("donor-form")
.addEventListener("submit", async (e) => {

  e.preventDefault();

  const msg = document.getElementById("donor-msg");
  const submitBtn = e.target.querySelector('[type="submit"]');

  const formData = Object.fromEntries(
    new FormData(e.target).entries()
  );

  formData.age = parseInt(formData.age, 10);

  submitBtn.disabled = true;
  submitBtn.textContent = "नोंदणी होत आहे...";

  const { error } = await db
    .from("donors")
    .insert([formData]);

  msg.classList.remove("hidden");

  if (error) {

    console.error(error);

    msg.className =
      "text-center text-sm font-semibold mt-4 text-rose-600";

    msg.textContent =
      "नोंदणी करताना अडचण आली: " + error.message;

  } else {

    msg.className =
      "text-center text-sm font-semibold mt-4 text-emerald-600";

    msg.textContent =
      "❤️ धन्यवाद! तुमची रक्तदाता नोंदणी यशस्वी झाली.";

    e.target.reset();

    await loadDonors();
  }

  submitBtn.disabled = false;
  submitBtn.textContent = "❤️ रक्तदाता म्हणून नोंदणी करा";

});

// ==========================================
// BLOOD REQUEST MODAL
// ==========================================

function openRequestModal() {

  const modal = document.getElementById("request-modal");

  if (!modal) return;

  modal.classList.remove("hidden");
  modal.classList.add("flex");

  document.body.style.overflow = "hidden";
}

function closeRequestModal() {

  const modal = document.getElementById("request-modal");

  if (!modal) return;

  modal.classList.add("hidden");
  modal.classList.remove("flex");

  document.body.style.overflow = "";
}

// ==========================================
// SUBMIT BLOOD REQUEST
// ==========================================

document.getElementById("request-form")
.addEventListener("submit", async (e) => {

  e.preventDefault();

  const msg = document.getElementById("req-msg");
  const submitBtn = e.target.querySelector('[type="submit"]');

  const formData = Object.fromEntries(
    new FormData(e.target).entries()
  );

  submitBtn.disabled = true;
  submitBtn.textContent = "विनंती सबमिट होत आहे...";

  const { error } = await db
    .from("blood_requests")
    .insert([formData]);

  msg.classList.remove("hidden");

  if (error) {

    console.error(error);

    msg.className =
      "text-center text-sm font-semibold mt-4 text-rose-600";

    msg.textContent =
      "विनंती सबमिट झाली नाही: " + error.message;

    submitBtn.disabled = false;
    submitBtn.textContent = "रक्ताची विनंती सबमिट करा";

  } else {

    msg.className =
      "text-center text-sm font-semibold mt-4 text-emerald-600";

    msg.textContent =
      "❤️ तुमची रक्तविनंती यशस्वीरीत्या नोंदवली आहे.";

    e.target.reset();

    await loadStats();

    submitBtn.textContent = "विनंती यशस्वी!";

    setTimeout(() => {
      closeRequestModal();

      submitBtn.disabled = false;
      submitBtn.textContent = "रक्ताची विनंती सबमिट करा";

      msg.classList.add("hidden");

    }, 1500);

  }

});

// ==========================================
// INITIALIZATION
// ==========================================

async function initializeLifeDrop() {

  await loadBloodGroups();

  await Promise.all([
    loadDonors(),
    loadStats()
  ]);

}

initializeLifeDrop();
