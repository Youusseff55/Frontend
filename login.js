document.getElementById("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value;

  const emailErr = document.getElementById("loginEmailErr");
  const passErr = document.getElementById("loginPassErr");
  const loginBtn = document.getElementById("loginBtn");
  let valid = true;

  if (!email.includes("@")) {
    emailErr.innerText = "Invalid email format";
    valid = false;
  } else emailErr.innerText = "";

  if (!password) {
    passErr.innerText = "Password is required";
    valid = false;
  } else passErr.innerText = "";

  if (!valid) return;

  loginBtn.disabled = true;
  loginBtn.innerText = "Logging in...";

  try {
    const res = await fetch(`${API}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ email, password })
    });

    const data = await res.json().catch(() => ({}));

    if (res.ok) {
      const role = String(data.user?.role || data.user?.ROLE || "").trim().toLowerCase();
      if (role === "admin") {
        window.location.href = "admin.html";
      } else if (role === "mechanic") {
        window.location.href = "mechanic.html";
      } else {
        window.location.href = "home.html";
      }
    } else {
      passErr.innerText = data.message || "Login failed";
    }
  } catch (err) {
    passErr.innerText = "Could not connect to server. Is the backend running?";
  } finally {
    loginBtn.disabled = false;
    loginBtn.innerText = "Login";
  }
});