async function getServices() {
    const result = document.getElementById('result');
    const serviceSelect = document.getElementById('bookServiceId');
    result.innerHTML = '<p class="placeholder">Loading services...</p>';

    try {
        const response = await fetch(`${API}/services`, {
            method: 'GET',
            credentials: 'include'
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || 'Failed to fetch services');
        }

        const services = data.data || [];

        if (services.length === 0) {
            result.innerHTML = '<p class="placeholder">No services available.</p>';
            serviceSelect.innerHTML = '<option value="">No services available</option>';
            return;
        }

        result.innerHTML = '';
        serviceSelect.innerHTML = '<option value="">Select a service...</option>';

        services.forEach(service => {
            const id = Number(service.ID);
            const priceEgp = Number(service.PRICE).toFixed(2);

            const card = document.createElement('div');
            card.className = 'service-card';
            card.innerHTML = `
                <h3>${esc(service.SERVICE_NAME)}</h3>
                <p><strong>Service ID:</strong> ${esc(id)}</p>
                <p class="capitalize"><strong>Category:</strong> ${esc(service.CATEGORY)}</p>
                <p><strong>Duration:</strong> ${esc(service.DURATION_HOURS)} hr(s)</p>
                <p><strong>Available Days:</strong> ${esc(service.AVAILABLE_DAYS)}</p>
                <p class="price">${priceEgp} EGP</p>
                <button type="button" onclick="selectService(${id})" style="margin-top:14px; width:100%;">
                    Book This Service
                </button>
            `;
            result.appendChild(card);

            const option = document.createElement('option');
            option.value = id;
            option.textContent = `#${id} - ${service.SERVICE_NAME} (${priceEgp} EGP)`;
            serviceSelect.appendChild(option);
        });

    } catch (error) {
        const msg = error instanceof TypeError
            ? 'Cannot connect to server. Is the backend running?'
            : error.message;
        result.innerHTML = `<p class="error">${esc(msg)}</p>`;
    }
}

async function selectService(serviceId) {
    document.getElementById('bookServiceId').value = String(serviceId);
    document.getElementById('book').scrollIntoView({ behavior: 'smooth' });


    await fetch(`${API}/services/${serviceId}`, {
        method: 'GET',
        credentials: 'include'
    }).catch(() => {});
}

async function getLastViewed() {
    const info = document.getElementById('lastViewedText');
    info.innerText = 'Checking last viewed service...';

    try {
        const res = await fetch(`${API}/services/last-viewed`, {
            method: 'GET',
            credentials: 'include'
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.data) {
            info.innerText = 'No recently viewed service yet. Click "Book This Service" on any service first.';
            return;
        }

        info.innerText = `Last viewed: ${data.data.SERVICE_NAME} (${Number(data.data.PRICE).toFixed(2)} EGP)`;
    } catch (err) {
        info.innerText = 'Cannot connect to server.';
    }
}

async function checkAvailableSlots() {
    const serviceId = document.getElementById('bookServiceId').value;
    const date = document.getElementById('bookDate').value;
    const slotsInfo = document.getElementById('slotsInfo');
    const slotSelect = document.getElementById('bookTimeSlot');
    const bookErr = document.getElementById('bookErr');

    bookErr.innerText = '';
    slotsInfo.innerText = '';

    if (!serviceId || !date) {
        bookErr.innerText = 'Please select a Service and Appointment Date first.';
        return;
    }

    slotsInfo.innerText = 'Checking available slots...';

    try {
        const res = await fetch(
            `${API}/bookings/available-slots?service_id=${encodeURIComponent(serviceId)}&date=${encodeURIComponent(date)}`,
            { method: 'GET', credentials: 'include' }
        );

        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
            bookErr.innerText = data.message || 'Could not check slots.';
            slotsInfo.innerText = '';
            return;
        }

        if (!data.available_slots || data.available_slots.length === 0) {
            slotsInfo.innerText = data.message || 'No slots available on this date.';
            slotSelect.innerHTML = '<option value="">No slots available</option>';
            return;
        }

        slotSelect.innerHTML = data.available_slots
            .map(slot => `<option value="${esc(slot)}">${esc(slot)}</option>`)
            .join('');

        slotsInfo.innerText = `Available on ${data.day} (${data.date}): ${data.available_slots.join(', ')}`;
    } catch (err) {
        slotsInfo.innerText = '';
        bookErr.innerText = 'Cannot connect to server. Is the backend running?';
    }
}

document.getElementById('bookingForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const service_id = Number(document.getElementById('bookServiceId').value);
    const car_model = document.getElementById('bookCarModel').value.trim();
    const plate_number = document.getElementById('bookPlateNumber').value.trim();
    const appointment_date = document.getElementById('bookDate').value;
    const time_slot = document.getElementById('bookTimeSlot').value;

    const bookErr = document.getElementById('bookErr');
    const bookSuccess = document.getElementById('bookSuccess');
    const bookBtn = document.getElementById('bookBtn');

    bookErr.innerText = '';
    bookSuccess.innerText = '';

    if (!service_id || !car_model || !plate_number || !appointment_date || !time_slot) {
        bookErr.innerText = 'All booking fields are required.';
        return;
    }

    bookBtn.disabled = true;
    bookBtn.innerText = 'Booking...';

    try {
        const res = await fetch(`${API}/bookings`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
                service_id,
                car_model,
                plate_number,
                appointment_date,
                time_slot
            })
        });

        if (res.status === 401) {
            bookErr.innerText = 'Please log in first to create a booking.';
            return;
        }

        const data = await res.json().catch(() => ({}));

        if (res.status === 201) {
            bookSuccess.innerText = `${data.message} (Booking #${data.booking_id})`;
            document.getElementById('bookingForm').reset();
            document.getElementById('slotsInfo').innerText = '';
        } else {
            bookErr.innerText = data.message || 'Booking failed.';
        }
    } catch (err) {
        bookErr.innerText = 'Cannot connect to server. Is the backend running?';
    } finally {
        bookBtn.disabled = false;
        bookBtn.innerText = 'Confirm Booking';
    }
});


getServices();