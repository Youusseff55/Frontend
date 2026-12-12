async function initMechanic() {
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

    if (!user || String(user.ROLE || "").trim().toLowerCase() !== "mechanic") {
      window.location.href = "home.html";
      return;
    }

    document.getElementById("mechanicWelcome").textContent = "Mechanic Panel — " + user.USERNAME;
    loadMechanicBookings();
  } catch (err) {
    console.error(err);
  }
}

async function logout() {
  await fetch(`${API}/auth/logout`, { method: "POST", credentials: "include" });
  window.location.href = "login.html";
}

async function loadMechanicBookings() {
  const container = document.getElementById("mechanicBookingsList");
  container.innerHTML = '<p class="placeholder">Loading assigned bookings...</p>';

  try {
    const res = await fetch(`${API}/bookings/mechanic/my-jobs`, {
      method: "GET",
      credentials: "include"
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      container.innerHTML = `<p class="error">${esc(data.message || "Failed to load jobs")}</p>`;
      return;
    }

    const bookings = data.data || [];
    if (bookings.length === 0) {
      container.innerHTML = '<p class="placeholder">No bookings assigned to you yet.</p>';
      return;
    }

    container.innerHTML = "";
    bookings.forEach(b => {
      const bookingId = Number(b.BOOKING_ID);
      const card = document.createElement("div");
      card.className = "service-card";
      card.innerHTML = `
        <h3>Booking #${esc(bookingId)}</h3>
        <p><strong>Customer:</strong> ${esc(b.CUSTOMER_NAME)}</p>
        <p><strong>Service:</strong> ${esc(b.SERVICE_NAME)} (${esc(b.DURATION_HOURS)} hr(s))</p>
        <p><strong>Car:</strong> ${esc(b.CAR_MODEL)} (${esc(b.PLATE_NUMBER)})</p>
        <p><strong>Date & Slot:</strong> ${esc(b.APPOINTMENT_DATE)} at ${esc(b.TIME_SLOT)}</p>
        <p><strong>Current Status:</strong> ${esc(b.STATUS)}</p>

        ${b.STATUS !== "Cancelled" ? `
          <div class="card-actions">
            <select id="mechStatus_${bookingId}">
              <option value="In Progress" ${b.STATUS === "In Progress" ? "selected" : ""}>In Progress</option>
              <option value="Completed" ${b.STATUS === "Completed" ? "selected" : ""}>Completed</option>
            </select>
            <button type="button" onclick="updateJobStatus(${bookingId})">Update Status</button>
          </div>
        ` : ""}
      `;
      container.appendChild(card);
    });
  } catch (err) {
    container.innerHTML = '<p class="error">Cannot connect to server.</p>';
  }
}

async function updateJobStatus(bookingId) {
  const status = document.getElementById(`mechStatus_${bookingId}`).value;

  try {
    const res = await fetch(`${API}/bookings/${bookingId}/status`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ status })
    });

    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      loadMechanicBookings();
    } else {
      alert(data.message || "Failed to update job status");
    }
  } catch (err) {
    alert("Cannot connect to server.");
  }
}

initMechanic();