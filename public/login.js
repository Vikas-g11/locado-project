// public/login.js
console.log("login.js loaded");

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("loginForm");
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value.trim();
    const msg = document.getElementById("loginMsg");
    if (msg) msg.textContent = "";

    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok || !data.ok) {
        if (msg) msg.textContent = data.message || "Invalid credentials";
        return;
      }

      // Save login info
      localStorage.setItem("userId", data.userId);
      localStorage.setItem("role", data.role || "customer");

      // Reset skip flag so new login can ask notifications again
      localStorage.removeItem("noti_skipped");

      // Login success popup
      await Swal.fire({
        title: "Login Successful!",
        text: "Welcome back!",
        icon: "success",
        timer: 1200,
        showConfirmButton: false,
      });

      // Go home (home will ask location + notification properly)
      window.location.href = "/";
    } catch (err) {
      console.error("login error", err);
      if (msg) msg.textContent = "Network error. Try again.";
    }
  });
});
