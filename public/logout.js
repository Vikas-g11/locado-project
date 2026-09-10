// logout.js
document.addEventListener("DOMContentLoaded", () => {
  const logoutBtn = document.getElementById("logoutBtn");
  if (!logoutBtn) return;

  logoutBtn.addEventListener("click", () => {
    // remove user session
    localStorage.removeItem("userId");
    localStorage.removeItem("role");

    // remove location cache
    localStorage.removeItem("userLat");
    localStorage.removeItem("userLon");

    // remove store session
    localStorage.removeItem("storeId");

    // notification skip reset (so next login can ask again)
    localStorage.removeItem("noti_skipped");

    alert("Logged out successfully");
    window.location.href = "/login.html"; // change if your login page name is different
  });
});
