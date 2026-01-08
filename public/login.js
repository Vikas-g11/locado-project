// public/login.js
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
        body: JSON.stringify({ email, password })
      });

      const data = await res.json();

      if (!res.ok || !data.ok) {
        msg.textContent = data.message || "Invalid credentials";
        return;
      }

      // save login info
      localStorage.setItem("userId", data.userId);
      if (data.role) localStorage.setItem("role", data.role);

      // Login success popup
      Swal.fire({
        title: "Login Successful!",
        text: "Welcome back!",
        icon: "success",
        confirmButtonText: "Continue",
        timer: 1200,
        showConfirmButton: false
      });

      // ASK LOCATION **AFTER LOGIN**
      setTimeout(() => {
        requestLocation(data.userId);
      }, 1200);

    } catch (err) {
      console.error("login error", err);
      msg.textContent = "Network error. Try again.";
    }
  });
});


// ============================
// LOCATION REQUEST FUNCTION
// ============================
async function requestLocation(userId) {
  if (!navigator.geolocation) {
    window.location.href = "/";
    return;
  }

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;

      // save to backend
      await fetch("/api/save-location", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, lat, lon })
      });

      console.log("Location Saved:", lat, lon);
      window.location.href = "/";
    },
    (err) => {
      console.warn("User denied location.");
      window.location.href = "/";
    }
  );
}
