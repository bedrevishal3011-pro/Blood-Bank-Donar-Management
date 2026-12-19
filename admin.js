// Replace with your Supabase Project credentials (Settings -> API)
const SUPABASE_URL = "https://itiaowndqjxkjmtutngx.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Iml0aWFvd25kcWp4a2ptdHV0bmd4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc2NzE0NDMsImV4cCI6MjExMzI0NzQ0M30.wvng0kYHT0KOoSBOAEVe2dtX-9j-wHnXlwtd3a_GtEs";

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Check existing session
function checkSession() {
  const loggedAdmin = localStorage.getItem("bbdms_admin");
  if (loggedAdmin) {
    document.getElementById("login-view").classList.add("hidden");
    document.getElementById("dashboard-view").classList.remove("hidden");
    document.getElementById("welcome-admin").textContent = `Logged in as: ${loggedAdmin}`;
    loadAdminDonors();
    loadAdminRequests();
  }
}

// Login Handler
document.getElementById("admin-login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const username = document.getElementById("admin-username").value.trim().toLowerCase();
  const password = document.getElementById("admin-password").value.trim();
  const errEl = document.getElementById("login-error");
  errEl.classList.add("hidden");

  const { data, error } = await db
    .from("admins")
    .select("username")
    .eq("username", username)
    .eq("password", password)
    .maybeSingle();

  if (error || !data) {
    errEl.textContent = "Invalid username or password!";
    errEl.classList.remove("hidden");
    return;
  }

  localStorage.setItem("bbdms_admin", data.username);
  checkSession();
});

// Logout
function adminLogout() {
  localStorage.removeItem("bbdms_admin");
  location.reload();
}

// Load Donors
async function loadAdminDonors() {
  const tbody = document.getElementById("admin-donors-body");
  const { data, error } = await db.from("donors").select("*").order("created_at", { ascending: false });
  if (error) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center py-6 text-rose-600">${error.message}</td></tr>`;
    return;
  }

  document.getElementById("adm-stat-donors").textContent = data.length;
  if (data.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center py-6 text-slate-400">No donors registered yet.</td></tr>`;
    return;
  }

  tbody.innerHTML = data.map(d => `
    <tr class="hover:bg-slate-50">
      <td class="px-6 py-3 font-semibold">${d.full_name}</td>
      <td class="px-6 py-3"><span class="bg-rose-100 text-rose-700 font-bold px-2.5 py-0.5 rounded-lg text-xs">${d.blood_group}</span></td>
      <td class="px-6 py-3">${d.city}</td>
      <td class="px-6 py-3">${d.mobile_number}</td>
      <td class="px-6 py-3">${d.age}</td>
      <td class="px-6 py-3 text-right">
        <button onclick="deleteDonor(${d.id})" class="text-xs font-semibold text-rose-600 hover:underline">Delete</button>
      </td>
    </tr>
  `).join("");
}

async function deleteDonor(id) {
  if (!confirm("Delete this donor?")) return;
  await db.from("donors").delete().eq("id", id);
  loadAdminDonors();
}

// Load Blood Requests
async function loadAdminRequests() {
  const tbody = document.getElementById("admin-requests-body");
  const { data, error } = await db.from("blood_requests").select("*").order("created_at", { ascending: false });
  if (error) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center py-6 text-rose-600">${error.message}</td></tr>`;
    return;
  }

  document.getElementById("adm-stat-requests").textContent = data.length;
  document.getElementById("adm-stat-pending").textContent = data.filter(r => r.status === "Pending").length;

  if (data.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center py-6 text-slate-400">No blood requests yet.</td></tr>`;
    return;
  }

  tbody.innerHTML = data.map(r => `
    <tr class="hover:bg-slate-50">
      <td class="px-6 py-3 font-semibold">${r.requester_name}</td>
      <td class="px-6 py-3"><span class="bg-rose-100 text-rose-700 font-bold px-2.5 py-0.5 rounded-lg text-xs">${r.blood_group_needed}</span></td>
      <td class="px-6 py-3">${r.city}</td>
      <td class="px-6 py-3">${r.requester_phone}</td>
      <td class="px-6 py-3">
        <select onchange="updateRequestStatus(${r.id}, this.value)" class="border border-slate-300 rounded-lg px-2 py-1 text-xs font-semibold">
          <option value="Pending" ${r.status === "Pending" ? "selected" : ""}>Pending</option>
          <option value="Approved" ${r.status === "Approved" ? "selected" : ""}>Approved</option>
          <option value="Completed" ${r.status === "Completed" ? "selected" : ""}>Completed</option>
          <option value="Cancelled" ${r.status === "Cancelled" ? "selected" : ""}>Cancelled</option>
        </select>
      </td>
      <td class="px-6 py-3 text-right">
        <button onclick="deleteRequest(${r.id})" class="text-xs font-semibold text-rose-600 hover:underline">Delete</button>
      </td>
    </tr>
  `).join("");
}

async function updateRequestStatus(id, status) {
  await db.from("blood_requests").update({ status }).eq("id", id);
  loadAdminRequests();
}

async function deleteRequest(id) {
  if (!confirm("Delete this request?")) return;
  await db.from("blood_requests").delete().eq("id", id);
  loadAdminRequests();
}

// Init
checkSession();
