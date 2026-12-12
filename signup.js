document.getElementById("signupForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const name = document.getElementById("signupName").value.trim();
  const email = document.getElementById("signupEmail").value.trim();
  const password = document.getElementById("signupPassword").value;

  const nameErr = document.getElementById("nameErr");
  const emailErr = document.getElementById("signupEmailErr");
  const passErr = document.getElementById("signupPassErr");
  const signupBtn = document.getElementById("signupBtn");
  let valid = true;

  if (name.length < 2) {
    nameErr.innerText = "Name too short";
    valid = false;
  } else nameErr.innerText = "";

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    emailErr.innerText = "Invalid email";
    valid = false;
  } else emailErr.innerText = "";

  const strong = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/;
  if (!strong.test(password)) {
    passErr.innerText = "8+ chars with upper, lower, number and special character";
    valid = false;
  } else passErr.innerText = "";

  if (!valid) return;

  signupBtn.disabled = true;
  signupBtn.innerText = "Creating account...";

  try {
    const res = await fetch(`${API}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ username: name, email, password })
    });

    const data = await res.json().catch(() => ({}));

    if (res.ok) {
      window.location.href = "home.html";
    } else {
      passErr.innerText = data.message || "Signup failed";
    }
  } catch (err) {
    passErr.innerText = "Could not connect to server. Is the backend running?";
  } finally {
    signupBtn.disabled = false;
    signupBtn.innerText = "Create Account";
  }
});