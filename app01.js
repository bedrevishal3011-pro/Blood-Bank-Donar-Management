// Replace with your Supabase Project credentials (Settings -> API)
const SUPABASE_URL = "https://itiaowndqjxkjmtutngx.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Iml0aWFvd25kcWp4a2ptdHV0bmd4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc2NzE0NDMsImV4cCI6MjExMzI0NzQ0M30.wvng0kYHT0KOoSBOAEVe2dtX-9j-wHnXlwtd3a_GtEs";

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Load Blood Groups into dropdowns
async function loadBloodGroups() {
  const { data, error } = await db.from("blood_groups").select("group_name").order("group_name");
  if (error || !data) return;

  const selects = ["filter-group", "donor-blood-group", "req-blood-group"];
  selects.forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    data.forEach((bg) => {
      const opt = document.createElement("option");
      opt.value = bg.group_name;
      opt.textContent = bg.group_name;
      el.appendChild(opt);
    });
  });
}

// Load Available Donors
async function loadDonors() {
  const grid = document.getElementById("donors-grid");
  const group = document.getElementById("filter-group").value;
  const city = document.getElementById("filter-city").value.trim();

  grid.innerHTML = `<div class="col-span-full text-center py-10 text-slate-400">Loading donors...</div>`;

  let query = db.from("donors").select("*").eq("is_available", true).order("created_at", { ascending: false });
  if (group) query = query.eq("blood_group", group);
  if (city) query = query.ilike("city", `%${city}%`);

  const { data, error } = await query;
  if (error) {
    grid.innerHTML = `<div class="col-span-full text-center py-10 text-rose-600">Error loading donors: ${error.message}</div>`;
    return;
  }

  document.getElementById("stat-donors").textContent = data.length;

  if (data.length === 0) {
    grid.innerHTML = `<div class="col-span-full text-center py-10 text-slate-500">No matching donors found. Try another city or blood group.</div>`;
    return;
  }

  grid.innerHTML = data.map((d) => `
    <div class="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm hover:shadow-md transition flex flex-col justify-between">
      <div>
        <div class="flex items-start justify-between mb-3">
          <div>
            <h3 class="font-bold text-lg text-slate-900">${d.full_name}</h3>
            <p class="text-sm text-slate-500">${d.city} • ${d.age} yrs, ${d.gender}</p>
          </div>
          <span class="bg-rose-100 text-rose-700 font-extrabold px-3 py-1 rounded-xl text-sm">
            ${d.blood_group}
          </span>
        </div>
        ${d.address ? `<p class="text-xs text-slate-500 mb-4">${d.address}</p>` : ""}
      </div>
      <div class="flex gap-2 mt-2">
        <a href="tel:${d.mobile_number}" class="flex-1 text-center bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold py-2 rounded-xl transition">
          Call Donor
        </a>
        <a href="https://wa.me/91${d.mobile_number.replace(/\D/g, "")}" target="_blank" class="flex-1 text-center bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold py-2 rounded-xl transition">
          WhatsApp
        </a>
      </div>
    </div>
  `).join("");
}

// Load Stats
async function loadStats() {
  const { count } = await db.from("blood_requests").select("*", { count: "exact", head: true });
  document.getElementById("stat-requests").textContent = count || 0;
}

// Register New Donor
document.getElementById("donor-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = document.getElementById("donor-msg");
  const formData = Object.fromEntries(new FormData(e.target).entries());
  formData.age = parseInt(formData.age, 10);

  const { error } = await db.from("donors").insert([formData]);
  msg.classList.remove("hidden");
  if (error) {
    msg.className = "text-center text-sm font-medium mt-4 text-rose-600";
    msg.textContent = "Error: " + error.message;
  } else {
    msg.className = "text-center text-sm font-medium mt-4 text-emerald-600";
    msg.textContent = "Thank you! You are now registered as a blood donor.";
    e.target.reset();
    loadDonors();
  }
});

// Blood Request Modal
function openRequestModal() {
  const m = document.getElementById("request-modal");
  m.classList.remove("hidden");
  m.classList.add("flex");
}
function closeRequestModal() {
  const m = document.getElementById("request-modal");
  m.classList.add("hidden");
  m.classList.remove("flex");
}

document.getElementById("request-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = document.getElementById("req-msg");
  const formData = Object.fromEntries(new FormData(e.target).entries());

  const { error } = await db.from("blood_requests").insert([formData]);
  msg.classList.remove("hidden");
  if (error) {
    msg.className = "text-center text-sm font-medium mt-3 text-rose-600";
    msg.textContent = "Error: " + error.message;
  } else {
    msg.className = "text-center text-sm font-medium mt-3 text-emerald-600";
    msg.textContent = "Blood request submitted successfully!";
    e.target.reset();
    loadStats();
    setTimeout(closeRequestModal, 1200);
  }
});

// Init
loadBloodGroups();
loadDonors();
loadStats();
