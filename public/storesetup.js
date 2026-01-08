// public/storesetup.js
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

  // modal elements (IDs here belong to the modal markup, keep them separate)
  const openStoreBtn = document.getElementById("openStoreBtn"); // modal button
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

  const addProductBtn = document.getElementById("addProductBtn");

  // Utility
  const show = (el) => el && (el.style.display = "flex");
  const hide = (el) => el && (el.style.display = "none");

  // Modal open/close
  setupBtn?.addEventListener("click", () => show(modal));
  overlay?.addEventListener("click", () => hide(modal));
  closeBtn?.addEventListener("click", () => hide(modal));
  cancelBtn?.addEventListener("click", () => hide(modal));

  // Toggle UI
  function updateUI() {
    if (dontRadio?.checked) {
      storeForm?.classList.remove("hidden");
      haveSection?.classList.add("hidden");
    } else {
      haveSection?.classList.remove("hidden");
      storeForm?.classList.add("hidden");
    }
  }
  haveRadio?.addEventListener("change", updateUI);
  dontRadio?.addEventListener("change", updateUI);
  updateUI();

  // GEOLOCATION
  getLocationBtn?.addEventListener("click", () => {
    locationStatus.textContent = "Requesting location...";
    if (!navigator.geolocation) {
      locationStatus.textContent = "Geolocation not supported";
      return;
    }
    // FORCE FRESH LOCATION FOR STORE (IMPORTANT)
getLocationBtn?.addEventListener("click", () => {
  locationStatus.textContent = "Detecting store location...";

  if (!navigator.geolocation) {
    locationStatus.textContent = "Geolocation not supported";
    return;
  }

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const { latitude, longitude } = pos.coords;

      // STORE ONLY FRESH GPS HERE
      storeForm.dataset.lat = latitude;
      storeForm.dataset.lon = longitude;

      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`
        );
        const data = await res.json();

        if (data?.display_name) {
          locFull.value = data.display_name;
          locArea.value = data.address?.suburb || data.address?.neighbourhood || "";
          locRoad.value = data.address?.road || "";
          locPincode.value = data.address?.postcode || "";
          locationStatus.textContent = "📍 Store location detected";
        } else {
          locationStatus.textContent = "Location detected, fill address manually";
        }
      } catch (err) {
        console.error(err);
        locationStatus.textContent = "Location detected, address lookup failed";
      }
    },
    (err) => {
      console.error(err);
      locationStatus.textContent =
        "❌ Please allow location while standing at your store";
    },
    {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0 // 🔥 THIS FORCES FRESH LOCATION
    }
  );
});

  // CREATE STORE (modal)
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
    lat: storeForm.dataset.lat || null,
    lon: storeForm.dataset.lon || null
  };

  if (!payload.ownerName || !payload.storeName || !payload.email || !payload.password || payload.password.length < 6) {
    alert("Fill all required fields. Password must be at least 6 chars.");
    return;
  }

  try {
    const res = await fetch("/api/setup-store", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const result = await res.json();

  // NEW STORE → go to add product
  if (result.created) {
    localStorage.setItem("storeId", result.storeId);
    alert("✅ Store created! Add your first product.");
    window.location.href = `/store-dashboard.html?storeId=${encodeURIComponent(data.storeId)}`;
    return;
  }

  // EXISTING STORE → go to dashboard
  if (result.exists) {
    localStorage.setItem("storeId", result.storeId);
    alert("Store already exists. Opening dashboard...");
    window.location.href = `/store-dashboard.html?storeId=${encodeURIComponent(result.storeId)}`;
    return;
  }

  alert("❌ Failed: " + (result.message || "Unknown error"));

} catch (err) {
  console.error("create store error:", err);
  alert("Network error, try again.");
}


  });
  // ENABLE OPEN STORE BUTTON WHEN EMAIL + PASSWORD ENTERED
function toggleOpenStoreBtn() {
  const emailOk = storeLoginEmail.value.trim().length > 0;
  const passOk = storeLoginPassword.value.trim().length > 0;

  if (emailOk && passOk) {
    openStoreBtn.disabled = false;
    openStoreBtn.classList.remove("disabled-btn");
  } else {
    openStoreBtn.disabled = true;
    openStoreBtn.classList.add("disabled-btn");
  }
}

storeLoginEmail.addEventListener("input", toggleOpenStoreBtn);
storeLoginPassword.addEventListener("input", toggleOpenStoreBtn);

// initial state
toggleOpenStoreBtn();

  // OPEN STORE (modal) — *only for the modal UI*, not the separate openstore.html page
  openStoreBtn?.addEventListener("click", async () => {
    const email = storeLoginEmail.value.trim();
    const password = storeLoginPassword.value.trim();
    if (!email || !password) {
      storeLoginMsg.textContent = "Enter email and password.";
      return;
    }
    try {
      const res = await fetch("/api/open-store", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (data.ok) {
  localStorage.setItem("storeId", data.storeId);
  window.location.href = `/store-dashboard.html?storeId=${encodeURIComponent(data.storeId)}`;
}
else {
        storeLoginMsg.textContent = data.message || "Invalid credentials";
      }
    } catch (err) {
      console.error("open store modal error", err);
      storeLoginMsg.textContent = "Network error.";
    }
  });

  // Add product quick link if store already opened
  const storeId = localStorage.getItem("storeId");
  if (storeId && addProductBtn) {
    addProductBtn.classList.remove("hidden");
    addProductBtn.addEventListener("click", () => {
      window.location.href = `/add-product?storeId=${storeId}`;
    });
  }
});
