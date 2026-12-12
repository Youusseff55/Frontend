let activeMechanics = [];

async function initAdmin() {
  try {
    const res = await fetch(`${API}/auth/me`, {
      method: "GET",
      credentials: "include"
    });

    if (res.status === 401) {
      window.location.href = "login.html";
      return;
    }

    const data = await res.json();
    const user = data.user;

    if (!user || String(user.ROLE || "").trim().toLowerCase() !== "admin") {
      window.location.href = "home.html";
      return;
    }

    document.getElementById("adminWelcome").textContent = "Admin Dashboard — " + user.USERNAME;
    await loadAdminData();
  } catch (err) {
    console.error(err);
  }
}

async function loadAdminData() {
  await loadAdminMechanics();
  await loadAdminBookings();
  await loadAdminServices();
  await loadAdminUsers();
}

async function logout() {
  await fetch(`${API}/auth/logout`, { method: "POST", credentials: "include" });
  window.location.href = "login.html";
}


async function loadAdminBookings() {
  const container = document.getElementById("adminBookingsList");
  container.innerHTML = '<p class="placeholder">Loading bookings...</p>';

  try {
    const res = await fetch(`${API}/bookings`, {
      method: "GET",
      credentials: "include"
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      container.innerHTML = `<p class="error">${esc(data.message || "Failed to load bookings")}</p>`;
      return;
    }

    const bookings = data.data || [];
    if (bookings.length === 0) {
      container.innerHTML = '<p class="placeholder">No bookings found.</p>';
      return;
    }

    container.innerHTML = "";
    bookings.forEach(b => {
      const bookingId = Number(b.BOOKING_ID);
      const canAssign = b.STATUS !== "Cancelled" && b.STATUS !== "Completed";

      const mechOptions = activeMechanics.map(m => {
        const mechId = Number(m.MECHANIC_ID);
        const selected = Number(b.MECHANIC_ID) === mechId ? "selected" : "";
        return `<option value="${mechId}" ${selected}>Mechanic #${mechId} - ${esc(m.USERNAME)}</option>`;
      }).join("");

      const card = document.createElement("div");
      card.className = "service-card";
      card.innerHTML = `
        <h3>Booking #${esc(bookingId)}</h3>
        <p><strong>Customer:</strong> ${esc(b.CUSTOMER_NAME)} (${esc(b.CUSTOMER_EMAIL)})</p>
        <p><strong>Service:</strong> ${esc(b.SERVICE_NAME)} — ${Number(b.PRICE).toFixed(2)} EGP</p>
        <p><strong>Car:</strong> ${esc(b.CAR_MODEL)} (${esc(b.PLATE_NUMBER)})</p>
        <p><strong>Date & Slot:</strong> ${esc(b.APPOINTMENT_DATE)} at ${esc(b.TIME_SLOT)}</p>
        <p><strong>Mechanic:</strong> ${esc(b.MECHANIC_NAME || "Unassigned")} ${b.MECHANIC_ID ? `(ID: ${esc(b.MECHANIC_ID)})` : ""}</p>
        <p><strong>Status:</strong> ${esc(b.STATUS)}</p>

        ${canAssign ? `
          <div class="card-actions">
            <select id="assignMech_${bookingId}">
              <option value="">Select a mechanic...</option>
              ${mechOptions}
            </select>
            <button type="button" onclick="assignMechanic(${bookingId})">Assign Mechanic</button>
          </div>
        ` : ""}
      `;
      container.appendChild(card);
    });
  } catch (err) {
    container.innerHTML = '<p class="error">Cannot connect to server.</p>';
  }
}

async function assignMechanic(bookingId) {
  const mechanic_id = Number(document.getElementById(`assignMech_${bookingId}`).value);
  if (!mechanic_id) {
    alert("Please select a mechanic first.");
    return;
  }

  try {
    const res = await fetch(`${API}/bookings/${bookingId}/assign`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ mechanic_id })
    });

    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      loadAdminBookings();
    } else {
      alert(data.message || "Failed to assign mechanic");
    }
  } catch (err) {
    alert("Cannot connect to server.");
  }
}

// 2. SERVICES (GET, POST, PUT, DELETE)
async function loadAdminServices() {
  const container = document.getElementById("adminServicesList");
  container.innerHTML = '<p class="placeholder">Loading services...</p>';

  try {
    const res = await fetch(`${API}/services`, {
      method: "GET",
      credentials: "include"
    });

    const data = await res.json().catch(() => ({}));
    const services = data.data || [];

    if (services.length === 0) {
      container.innerHTML = '<p class="placeholder">No services available.</p>';
      return;
    }

    container.innerHTML = "";
    services.forEach(s => {
      const id = Number(s.ID);
      const card = document.createElement("div");
      card.className = "service-card";
      card.innerHTML = `
        <h3>${esc(s.SERVICE_NAME)}</h3>
        <p><strong>ID:</strong> ${esc(id)}</p>
        <p class="capitalize"><strong>Category:</strong> ${esc(s.CATEGORY)}</p>
        <p><strong>Duration:</strong> ${esc(s.DURATION_HOURS)} hr(s)</p>
        <p><strong>Days:</strong> ${esc(s.AVAILABLE_DAYS)}</p>
        <p class="price">${Number(s.PRICE).toFixed(2)} EGP</p>

        <div class="card-actions">
          <input type="number" id="editSrvPrice_${id}" min="1" value="${esc(s.PRICE)}" placeholder="Price (EGP)" />
          <input type="text" id="editSrvDays_${id}" value="${esc(s.AVAILABLE_DAYS)}" placeholder="Available Days" />
          <button type="button" onclick="updateService(${id})">Update Service</button>
          <button type="button" class="btn-danger" onclick="deleteService(${id})">Delete Service</button>
        </div>
      `;
      container.appendChild(card);
    });
  } catch (err) {
    container.innerHTML = '<p class="error">Cannot connect to server.</p>';
  }
}

document.getElementById("addServiceForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const service_name = document.getElementById("srvName").value.trim();
  const category = document.getElementById("srvCategory").value.trim();
  const price = Number(document.getElementById("srvPrice").value);
  const duration_hours = Number(document.getElementById("srvDuration").value);
  const available_days = document.getElementById("srvDays").value.trim();

  const srvErr = document.getElementById("srvErr");
  const srvSuccess = document.getElementById("srvSuccess");
  srvErr.innerText = "";
  srvSuccess.innerText = "";

  if (!service_name || !category || !price || !duration_hours || !available_days) {
    srvErr.innerText = "All service fields are required.";
    return;
  }

  try {
    const res = await fetch(`${API}/services`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ service_name, category, price, duration_hours, available_days })
    });

    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      srvSuccess.innerText = data.message || "Service added!";
      document.getElementById("addServiceForm").reset();
      loadAdminServices();
    } else {
      srvErr.innerText = data.message || "Failed to add service";
    }
  } catch (err) {
    srvErr.innerText = "Cannot connect to server.";
  }
});

async function updateService(serviceId) {
  const price = Number(document.getElementById(`editSrvPrice_${serviceId}`).value);
  const available_days = document.getElementById(`editSrvDays_${serviceId}`).value.trim();

  if (!price || !available_days) {
    alert("Price and Available Days are required.");
    return;
  }

  try {
    const res = await fetch(`${API}/services/${serviceId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ price, available_days })
    });

    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      loadAdminServices();
    } else {
      alert(data.message || "Failed to update service");
    }
  } catch (err) {
    alert("Cannot connect to server.");
  }
}

async function deleteService(serviceId) {
  try {
    const res = await fetch(`${API}/services/${serviceId}`, {
      method: "DELETE",
      credentials: "include"
    });

    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      loadAdminServices();
    } else {
      alert(data.message || "Failed to delete service");
    }
  } catch (err) {
    alert("Cannot connect to server.");
  }
}

// 3. MECHANICS (POST, GET all, GET /available?date&time_slot, DELETE)
function renderMechanics(mechanics) {
  const container = document.getElementById("adminMechanicsList");
  if (!mechanics || mechanics.length === 0) {
    container.innerHTML = '<p class="placeholder">No mechanics found.</p>';
    return;
  }

  container.innerHTML = "";
  mechanics.forEach(m => {
    const mechId = Number(m.MECHANIC_ID);
    const card = document.createElement("div");
    card.className = "service-card";
    card.innerHTML = `
      <h3>${esc(m.USERNAME)}</h3>
      <p><strong>Mechanic ID:</strong> ${esc(mechId)}</p>
      ${m.USER_ID ? `<p><strong>User ID:</strong> ${esc(m.USER_ID)}</p>` : ""}
      <p><strong>Email:</strong> ${esc(m.EMAIL)}</p>
      <p><strong>Phone:</strong> ${esc(m.PHONE)}</p>
      <p><strong>Experience:</strong> ${esc(m.EXPERIENCE_YEARS)} yr(s)</p>
      <button type="button" class="btn-danger" onclick="deleteMechanic(${mechId})" style="margin-top:12px; width:100%;">
        Delete Mechanic
      </button>
    `;
    container.appendChild(card);
  });
}

async function loadAdminMechanics() {
  const container = document.getElementById("adminMechanicsList");
  container.innerHTML = '<p class="placeholder">Loading mechanics...</p>';

  try {
    const res = await fetch(`${API}/mechanics`, {
      method: "GET",
      credentials: "include"
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      container.innerHTML = `<p class="error">${esc(data.message || "Failed to load mechanics")}</p>`;
      return;
    }

    activeMechanics = data.data || [];
    renderMechanics(activeMechanics);
  } catch (err) {
    container.innerHTML = '<p class="error">Cannot connect to server.</p>';
  }
}

async function loadAvailableMechanics() {
  const date = document.getElementById("filterMechDate").value;
  const time_slot = document.getElementById("filterMechSlot").value;
  const container = document.getElementById("adminMechanicsList");

  if (!date || !time_slot) {
    alert("Please select both a Date and Time Slot first.");
    return;
  }

  container.innerHTML = '<p class="placeholder">Checking available mechanics...</p>';

  try {
    const res = await fetch(
      `${API}/mechanics/available?date=${encodeURIComponent(date)}&time_slot=${encodeURIComponent(time_slot)}`,
      { method: "GET", credentials: "include" }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      container.innerHTML = `<p class="error">${esc(data.message || "Failed to check availability")}</p>`;
      return;
    }

    renderMechanics(data.data || []);
  } catch (err) {
    container.innerHTML = '<p class="error">Cannot connect to server.</p>';
  }
}

document.getElementById("addMechanicForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const username = document.getElementById("mechUsername").value.trim();
  const email = document.getElementById("mechEmail").value.trim();
  const password = document.getElementById("mechPassword").value;
  const phone = document.getElementById("mechPhone").value.trim();
  const experience_years = Number(document.getElementById("mechExp").value);

  const mechErr = document.getElementById("mechErr");
  const mechSuccess = document.getElementById("mechSuccess");
  mechErr.innerText = "";
  mechSuccess.innerText = "";

  if (!username || !email || !password || !phone || document.getElementById("mechExp").value === "") {
    mechErr.innerText = "All mechanic fields are required.";
    return;
  }

  try {
    const res = await fetch(`${API}/mechanics`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ username, email, password, phone, experience_years })
    });

    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      mechSuccess.innerText = data.message || "Mechanic created!";
      document.getElementById("addMechanicForm").reset();
      await loadAdminMechanics();
      await loadAdminBookings();
      await loadAdminUsers();
    } else {
      mechErr.innerText = data.message || "Failed to create mechanic";
    }
  } catch (err) {
    mechErr.innerText = "Cannot connect to server.";
  }
});

async function deleteMechanic(mechanicId) {
  try {
    const res = await fetch(`${API}/mechanics/${mechanicId}`, {
      method: "DELETE",
      credentials: "include"
    });

    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      await loadAdminMechanics();
      await loadAdminBookings();
      await loadAdminUsers();
    } else {
      alert(data.message || "Failed to delete mechanic");
    }
  } catch (err) {
    alert("Cannot connect to server.");
  }
}

// 4. USERS (GET, PUT role, DELETE)
async function loadAdminUsers() {
  const container = document.getElementById("adminUsersList");
  container.innerHTML = '<p class="placeholder">Loading users...</p>';

  try {
    const res = await fetch(`${API}/users`, {
      method: "GET",
      credentials: "include"
    });

    const data = await res.json().catch(() => ({}));
    const users = data.data || [];

    if (users.length === 0) {
      container.innerHTML = '<p class="placeholder">No users found.</p>';
      return;
    }

    container.innerHTML = "";
    users.forEach(u => {
      const userId = Number(u.ID);
      const isMechanic = u.ROLE === "mechanic";
      const card = document.createElement("div");
      card.className = "service-card";
      card.innerHTML = `
        <h3>${esc(u.USERNAME)}</h3>
        <p><strong>User ID:</strong> ${esc(userId)}</p>
        <p><strong>Email:</strong> ${esc(u.EMAIL)}</p>
        <p><strong>Role:</strong> ${esc(u.ROLE)}</p>

        <div class="card-actions">
          ${!isMechanic ? `
            <select id="userRole_${userId}">
              <option value="user" ${u.ROLE === "user" ? "selected" : ""}>user</option>
              <option value="admin" ${u.ROLE === "admin" ? "selected" : ""}>admin</option>
            </select>
            <button type="button" onclick="updateUserRole(${userId})">Update Role</button>
          ` : ""}
          <button type="button" class="btn-danger" onclick="deleteUser(${userId})">Delete User</button>
        </div>
      `;
      container.appendChild(card);
    });
  } catch (err) {
    container.innerHTML = '<p class="error">Cannot connect to server.</p>';
  }
}

async function updateUserRole(userId) {
  const role = document.getElementById(`userRole_${userId}`).value;

  try {
    const res = await fetch(`${API}/users/${userId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ role })
    });

    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      loadAdminUsers();
    } else {
      alert(data.message || "Failed to update role");
    }
  } catch (err) {
    alert("Cannot connect to server.");
  }
}

async function deleteUser(userId) {
  try {
    const res = await fetch(`${API}/users/${userId}`, {
      method: "DELETE",
      credentials: "include"
    });

    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      await loadAdminUsers();
      await loadAdminMechanics();
    } else {
      alert(data.message || "Failed to delete user");
    }
  } catch (err) {
    alert("Cannot connect to server.");
  }
}

initAdmin();