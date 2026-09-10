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

  // modal login elements
  const openStoreBtn = document.getElementById("openStoreBtn");
  const storeLoginEmail = document.getElementById("storeLoginEmail");
  const storeLoginPassword = document.getElementById("storeLoginPassword");
  const storeLoginMsg = document.getElementById("storeLoginMsg");

  // create store elements
  const createBtn = document.getElementById("createAccountModalBtn");
  const ownerName = document.getElementById("ownerNameModal");
  const storeName = document.getElementById("storeNameModal");
  const storeEmail = document.getElementById("storeEmailModal");
  const storePassword = document.getElementById("storePasswordModal");

  // category select
  const storeCategory = document.getElementById("storeCategory");

  // only WhatsApp number (single source)
  const storeWhatsapp = document.getElementById("storeWhatsapp");

  const locArea = document.getElementById("locArea");
  const locRoad = document.getElementById("locRoad");
  const locPincode = document.getElementById("locPincode");
  const locFull = document.getElementById("locFull");

  const getLocationBtn = document.getElementById("getLocationBtn");
  const locationStatus = document.getElementById("locationStatus");

  const addProductBtn = document.getElementById("addProductBtn");

  const show = (el) => el && (el.style.display = "flex");
  const hide = (el) => el && (el.style.display = "none");

  // ============================
  // Auto +91 default
  // ============================
  function normalizeWhatsappInput() {
    if (!storeWhatsapp) return;

    let v = (storeWhatsapp.value || "").trim();

    if (!v) {
      storeWhatsapp.value = "+91 ";
      return;
    }

    if (/^\d{10}$/.test(v)) {
      storeWhatsapp.value = "+91 " + v;
      return;
    }

    if (/^91\d{10}$/.test(v)) {
      storeWhatsapp.value = "+91 " + v.slice(2);
      return;
    }

    if (/^\+91\d{10}$/.test(v)) {
      storeWhatsapp.value = "+91 " + v.replace("+91", "");
      return;
    }

    if (/^91\s?\d{10}$/.test(v)) {
      const digits = v.replace(/\D/g, "").slice(-10);
      storeWhatsapp.value = "+91 " + digits;
      return;
    }

    storeWhatsapp.value = v;
  }

  storeWhatsapp?.addEventListener("focus", () => {
    if (!storeWhatsapp.value.trim()) storeWhatsapp.value = "+91 ";
  });

  storeWhatsapp?.addEventListener("blur", normalizeWhatsappInput);

  // ============================
  // Modal open/close
  // ============================
  setupBtn?.addEventListener("click", () => show(modal));
  overlay?.addEventListener("click", () => hide(modal));
  closeBtn?.addEventListener("click", () => hide(modal));
  cancelBtn?.addEventListener("click", () => hide(modal));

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

  // ============================
  // GPS Location Capture (Store)
  // ============================
  getLocationBtn?.addEventListener("click", () => {
    if (!locationStatus) return;
    locationStatus.textContent = "Detecting store location (GPS)...";

    if (!navigator.geolocation) {
      locationStatus.textContent = "Geolocation not supported in this browser.";
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;

        storeForm.dataset.lat = latitude;
        storeForm.dataset.lon = longitude;

        locationStatus.textContent = `GPS captured (Accuracy: ${Math.round(
          accuracy
        )}m). Fetching address...`;

        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`,
            { headers: { Accept: "application/json" } }
          );

          const data = await res.json();

          if (data?.display_name) {
            locFull.value = data.display_name;
            locArea.value =
              data.address?.suburb ||
              data.address?.neighbourhood ||
              data.address?.city_district ||
              "";
            locRoad.value = data.address?.road || "";
            locPincode.value = data.address?.postcode || "";

            locationStatus.textContent = `Store location saved (Accuracy: ${Math.round(
              accuracy
            )}m)`;
          } else {
            locationStatus.textContent =
              "GPS detected but address not found. Please fill manually.";
          }
        } catch (err) {
          console.error("Reverse address error:", err);
          locationStatus.textContent =
            "GPS detected but address fetch failed. Fill manually.";
        }
      },
      (err) => {
        console.error("GPS error:", err);

        if (err.code === 1) {
          locationStatus.textContent =
            "Permission denied. Please allow location access.";
        } else if (err.code === 2) {
          locationStatus.textContent =
            "Location unavailable. Turn ON GPS and try again.";
        } else if (err.code === 3) {
          locationStatus.textContent =
            "Timeout. Move to open area and try again.";
        } else {
          locationStatus.textContent =
            "Failed to detect location. Please try again.";
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 20000,
        maximumAge: 0,
      }
    );
  });

  // ============================
  // CREATE STORE
  // ============================
  createBtn?.addEventListener("click", async () => {
    normalizeWhatsappInput();

    const whatsappRaw = (storeWhatsapp?.value || "").trim();
    const whatsappDigits = whatsappRaw.replace(/\D/g, "");

    let finalWhatsapp = "";
    if (whatsappDigits.length === 10) {
      finalWhatsapp = "91" + whatsappDigits;
    } else if (whatsappDigits.length === 12 && whatsappDigits.startsWith("91")) {
      finalWhatsapp = whatsappDigits;
    }

    const payload = {
      ownerName: ownerName?.value.trim(),
      storeName: storeName?.value.trim(),
      email: storeEmail?.value.trim(),
      password: storePassword?.value.trim(),

      whatsappNumber: finalWhatsapp,

      // NEW category saved to DB
      storeCategory: storeCategory?.value || "all",

      locArea: locArea?.value.trim(),
      locRoad: locRoad?.value.trim(),
      locPincode: locPincode?.value.trim(),
      locFull: locFull?.value.trim(),
      lat: storeForm?.dataset.lat || null,
      lon: storeForm?.dataset.lon || null,
    };

    if (!payload.ownerName || !payload.storeName || !payload.email || !payload.password) {
      alert("Fill all required fields.");
      return;
    }

    if (!payload.storeCategory) {
      alert("Please select store category.");
      return;
    }

    if (payload.password.length < 6) {
      alert("Password must be at least 6 characters.");
      return;
    }

    if (!payload.whatsappNumber) {
      alert("WhatsApp number is required (example: +91 9876543210).");
      return;
    }

    if (!payload.lat || !payload.lon) {
      alert("Please click 'Get My Address' and allow GPS to set store location.");
      return;
    }

    try {
      const res = await fetch("/api/setup-store", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const result = await res.json();

      if (result.created) {
        localStorage.setItem("storeId", result.storeId);
        alert("Store created! Opening dashboard...");
        window.location.href = `/store-dashboard.html?storeId=${encodeURIComponent(
          result.storeId
        )}`;
        return;
      }

      if (result.exists) {
        localStorage.setItem("storeId", result.storeId);
        alert("Store already exists. Opening dashboard...");
        window.location.href = `/store-dashboard.html?storeId=${encodeURIComponent(
          result.storeId
        )}`;
        return;
      }

      alert("Failed: " + (result.message || "Unknown error"));
    } catch (err) {
      console.error("create store error:", err);
      alert("Network error, try again.");
    }
  });

  // ============================
  // ENABLE OPEN STORE BUTTON
  // ============================
  function toggleOpenStoreBtn() {
    if (!openStoreBtn || !storeLoginEmail || !storeLoginPassword) return;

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

  storeLoginEmail?.addEventListener("input", toggleOpenStoreBtn);
  storeLoginPassword?.addEventListener("input", toggleOpenStoreBtn);
  toggleOpenStoreBtn();

  // ============================
  // OPEN STORE (MODAL LOGIN)
  // ============================
  openStoreBtn?.addEventListener("click", async () => {
    const email = storeLoginEmail?.value.trim();
    const password = storeLoginPassword?.value.trim();

    if (!email || !password) {
      if (storeLoginMsg) storeLoginMsg.textContent = "Enter email and password.";
      return;
    }

    try {
      const res = await fetch("/api/open-store", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (data.ok) {
        localStorage.setItem("storeId", data.storeId);
        window.location.href = `/store-dashboard.html?storeId=${encodeURIComponent(
          data.storeId
        )}`;
      } else {
        if (storeLoginMsg) storeLoginMsg.textContent = data.message || "Invalid credentials";
      }
    } catch (err) {
      console.error("open store modal error", err);
      if (storeLoginMsg) storeLoginMsg.textContent = "Network error.";
    }
  });

  // ============================
  // ADD PRODUCT QUICK LINK
  // ============================
  const storeId = localStorage.getItem("storeId");
  if (storeId && addProductBtn) {
    addProductBtn.classList.remove("hidden");
    addProductBtn.addEventListener("click", () => {
      window.location.href = `/add-product?storeId=${encodeURIComponent(storeId)}`;
    });
  }

  console.log("storesetup.js fully loaded");
});
