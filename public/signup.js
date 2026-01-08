// public/signup.js
document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("signupForm");
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const name = document.getElementById("signupName").value.trim();
    const email = document.getElementById("signupEmail").value.trim();
    const pass = document.getElementById("signupPassword").value.trim();
    const confirm = document.getElementById("signupConfirm").value.trim();
    const msg = document.getElementById("signupMsg");
    if (msg) msg.textContent = "";

    if (pass !== confirm) {
      if (msg) msg.textContent = "Passwords do not match.";
      return;
    }

    try {
      const res = await fetch("/api/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password: pass, role: "customer" })
      });
      const data = await res.json();

      if (!res.ok || !data.ok) {
        if (msg) msg.textContent = data.message || "Signup failed";
        return;
      }

      // Auto-login: call /api/login to set cookie on the server
      const loginRes = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password: pass })
      });
      const loginData = await loginRes.json();
      if (!loginRes.ok || !loginData.ok) {
        if (msg) msg.textContent = "Signed up but auto-login failed. Please login manually.";
        // still redirect to login page
        window.location.href = "/login.html";
        return;
      }

      // Save client-side and redirect
      localStorage.setItem("userId", loginData.userId);
      if (loginData.role) localStorage.setItem("role", loginData.role);
      window.location.href = "/";
    } catch (err) {
      console.error("signup error", err);
      if (msg) msg.textContent = "Network error. Try again.";
    }
  });
});
