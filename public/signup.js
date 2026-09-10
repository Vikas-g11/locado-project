// public/signup.js
document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("signupForm");
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const name = signupName.value.trim();
    const email = signupEmail.value.trim();
    const pass = signupPassword.value.trim();
    const confirm = signupConfirm.value.trim();
    const msg = signupMsg;

    msg.textContent = "";

    if (pass !== confirm) {
      msg.textContent = "Passwords do not match";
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
        msg.textContent = data.message || "Signup failed";
        return;
      }

      // auto login
      const loginRes = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password: pass })
      });

      const loginData = await loginRes.json();
      if (!loginRes.ok || !loginData.ok) {
        window.location.href = "/login.html";
        return;
      }

      localStorage.setItem("userId", loginData.userId);
      localStorage.setItem("role", loginData.role || "customer");

      window.location.href = "/";
    } catch {
      msg.textContent = "Network error";
    }
  });
});
