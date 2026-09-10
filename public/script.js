// storesetup.js - handles modal create/open store
document.addEventListener("DOMContentLoaded", () => {
  const setupBtn = document.getElementById("setupBtn");
  const modal = document.getElementById("setupModal");
  const overlay = document.getElementById("modalOverlay");
  const closeBtn = document.getElementById("modalClose");
  const cancelBtn = document.getElementById("cancelBtn");
  const haveRadio = document.querySelector('input[name="acctStatus"][value="have"]');
  const dontRadio = document.querySelector('input[name="acctStatus"][value="dont"]');
  const haveSection = document.getElementById("haveAccountSection");
  const storeForm = document.getElementById("storeForm");

  const openStoreBtn = document.getElementById("openStoreBtn");
  const storeLoginEmail = document.getElementById("storeLoginEmail");
  const storeLoginPassword = document.getElementById("storeLoginPassword");
  const storeLoginMsg = document.getElementById("storeLoginMsg");

  const createBtn = document.getElementById("createAccountModalBtn");
  const ownerName = document.getElementById("ownerNameModal");
  const storeName = document.getElementById("storeNameModal");
  const storeEmail = document.getElementById("storeEmailModal");
  const storePassword = document.getElementById("storePasswordModal");
  const storeContact = document.getElementById("storeContact");
  const locArea = document.getElementById("locArea");
  const locRoad = document.getElementById("locRoad");
  const locPincode = document.getElementById("locPincode");
  const locFull = document.getElementById("locFull");
  const getLocationBtn = document.getElementById("getLocationBtn");
  const locationStatus = document.getElementById("locationStatus");

  // modal open/close
  const showModal = () => { modal.style.display = "flex"; modal.setAttribute("aria-hidden","false"); }
  const hideModal = () => { modal.style.display = "none"; modal.setAttribute("aria-hidden","true"); }

  setupBtn?.addEventListener("click", showModal);
  overlay?.addEventListener("click", hideModal);
  closeBtn?.addEventListener("click", hideModal);
  cancelBtn?.addEventListener("click", hideModal);

  function updateUI() {
    if (dontRadio && dontRadio.checked) {
      storeForm.classList.remove("hidden");
      haveSection.classList.add("hidden");
    } else {
      storeForm.classList.add("hidden");
      haveSection.classList.remove("hidden");
    }
  }
  haveRadio?.addEventListener("change", updateUI);
  dontRadio?.addEventListener("change", updateUI);
  updateUI();

  // get address via nominatim
  getLocationBtn?.addEventListener("click", () => {
    locationStatus.textContent = "Requesting location...";
    if (!navigator.geolocation) { locationStatus.textContent = "Geolocation not supported"; return; }
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}`);
        const d = await res.json();
        locArea.value = d.address?.suburb || d.address?.town || d.address?.neighbourhood || "";
        locRoad.value = d.address?.road || "";
        locPincode.value = d.address?.postcode || "";
        locFull.value = d.display_name || "";
        // attach coords to form dataset for server
        storeForm.dataset.lat = lat;
        storeForm.dataset.lon = lon;
        locationStatus.textContent = "Address filled. Verify and create.";
      } catch (err) {
        console.error("reverse geocode", err);
        locationStatus.textContent = "Failed to lookup address.";
      }
    }, () => { locationStatus.textContent = "Permission denied." }, { timeout: 8000 });
  });

  // create store
  createBtn?.addEventListener("click", async () => {
    const payload = {
      ownerName: ownerName.value.trim(),
      storeName: storeName.value.trim(),
      email: storeEmail.value.trim(),
      password: storePassword.value.trim(),
      contact: storeContact.value.trim(),
      locArea: locArea.value.trim(),
      locRoad: locRoad.value.trim(),
      locPincode: locPincode.value.trim(),
      locFull: locFull.value.trim(),
      lat: storeForm.dataset.lat,
      lon: storeForm.dataset.lon
    };
    if (!payload.ownerName || !payload.storeName || !payload.email || !payload.password || payload.password.length < 6) {
      alert("Fill required fields. Password min 6 chars.");
      return;
    }
    try {
      const res = await fetch("/api/setup-store", {
        method: "POST",
        headers: {"Content-Type":"application/json"},
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.created || data.exists) {
        localStorage.setItem("storeId", data.storeId);
        alert(data.created ? "Store created successfully" : "Store already exists. Opening...");
        hideModal();
        window.location.href =
        `/store-dashboard.html?storeId=${encodeURIComponent(data.storeId)}`;
        return;
      }
      alert(data.message || "Failed to create store");
    } catch (err) {
      console.error("create store error", err);
      alert("Network error. Try again.");
    }
  });

  // open existing store
  openStoreBtn?.addEventListener("click", async () => {
    storeLoginMsg.style.display = "none";
    const email = storeLoginEmail.value.trim();
    const password = storeLoginPassword.value.trim();
    if (!email || !password) {
      storeLoginMsg.style.display = "block";
      storeLoginMsg.textContent = "Enter email and password.";
      return;
    }
    try {
      const res = await fetch("/api/open-store", {
        method: "POST",
        headers: {"Content-Type":"application/json"},
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (data.ok) {
  localStorage.setItem("storeId", data.storeId);

  // Open the existing store's dashboard
  window.location.href =
    `/store-dashboard.html?storeId=${encodeURIComponent(data.storeId)}`;
} else {
        storeLoginMsg.style.display = "block";
        storeLoginMsg.textContent = data.message || "Invalid credentials";
      }
    } catch (err) {
      console.error("open store error", err);
      storeLoginMsg.style.display = "block";
      storeLoginMsg.textContent = "Network error.";
    }
  });
});
// LOGOUT FIX
document.addEventListener("DOMContentLoaded", () => {
  const logoutBtn = document.getElementById("logoutBtn");

  if (!logoutBtn) {
    console.log("logoutBtn not found");
    return;
  }

  logoutBtn.addEventListener("click", () => {
    // clear login session
    localStorage.removeItem("userId");
    localStorage.removeItem("storeId");
    localStorage.removeItem("userLat");
    localStorage.removeItem("userLon");

    alert("Logged out successfully!");
    window.location.href = "/";
  });

  console.log("Logout button ready");
});
// ============================
// SEARCH FUNCTIONALITY
// ============================

document.addEventListener("DOMContentLoaded", () => {

  const searchInput = document.getElementById("searchInput");
  const searchBtn = document.getElementById("searchBtn");

  if (!searchInput || !searchBtn) return;

  function performSearch() {
    const query = searchInput.value.trim();
    if (!query) return;
    window.location.href = `/search.html?q=${encodeURIComponent(query)}`;
  }

  searchBtn.addEventListener("click", performSearch);

  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      performSearch();
    }
  });

});
