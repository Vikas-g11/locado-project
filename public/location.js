console.log("location.js loaded");

let activeCategory = "";
let activeRequestId = 0;

const CATEGORY_LABELS = {
  tshirts: "T-Shirts",
  women: "Women Wear",
  men: "Men Wear",
  kids: "Kids Wear",
  winter: "Winter Wear",
  accessories: "Accessories",
  all: "All Categories",
};

window.addEventListener("DOMContentLoaded", () => {
  const userId = localStorage.getItem("userId");
  if (!userId) return;

  const notice = document.getElementById("locationNotice");
  const container = document.getElementById("storeContainer");
  if (!notice || !container) return;

  const latKey = `userLat_${userId}`;
  const lonKey = `userLon_${userId}`;

  setupCategoryFilters(latKey, lonKey);

  const savedLat = localStorage.getItem(latKey);
  const savedLon = localStorage.getItem(lonKey);

  container.innerHTML = "";

  if (savedLat && savedLon) {
    notice.textContent = "Loading nearby stores...";
    loadStores(savedLat, savedLon, activeCategory);
    refreshLocationIfMoved(latKey, lonKey);
    return;
  }

  notice.innerHTML = `
    <div style="padding:12px;background:#fff3cd;border-radius:8px">
      We need your location to show nearby stores<br><br>
      <button id="allowLocationBtn"
        style="padding:8px 14px;border:none;border-radius:6px;background:#ff8800;color:#fff;cursor:pointer">
        Allow Location
      </button>
    </div>
  `;

  document.getElementById("allowLocationBtn")?.addEventListener("click", () => {
    requestFirstTimeLocation(latKey, lonKey, notice);
  });
});

function setupCategoryFilters(latKey, lonKey) {
  const catButtons = document.querySelectorAll(".cat-box[data-category]");
  if (!catButtons.length) return;

  catButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeCategory = (btn.dataset.category || "").trim().toLowerCase();

      catButtons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");

      const lat = localStorage.getItem(latKey);
      const lon = localStorage.getItem(lonKey);
      const notice = document.getElementById("locationNotice");

      if (!lat || !lon) {
        if (notice) {
          notice.textContent = "Allow location first to filter stores by category.";
        }
        return;
      }

      loadStores(lat, lon, activeCategory);
    });
  });
}

function requestFirstTimeLocation(latKey, lonKey, notice) {
  if (!navigator.geolocation) {
    notice.textContent = "Location not supported";
    return;
  }

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;

      localStorage.setItem(latKey, lat);
      localStorage.setItem(lonKey, lon);

      await saveCustomerLocation(lat, lon);
      await reverseGeocodeAndSave(lat, lon);

      notice.textContent = "Location saved. Loading stores...";
      loadStores(lat, lon, activeCategory);
    },
    () => {
      notice.textContent = "Location denied. Location is required to continue.";
    },
    {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0,
    }
  );
}

function refreshLocationIfMoved(latKey, lonKey) {
  if (!navigator.geolocation) return;

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const newLat = pos.coords.latitude;
      const newLon = pos.coords.longitude;

      const oldLat = Number(localStorage.getItem(latKey));
      const oldLon = Number(localStorage.getItem(lonKey));

      if (!hasMovedSignificantly(oldLat, oldLon, newLat, newLon)) return;

      localStorage.setItem(latKey, newLat);
      localStorage.setItem(lonKey, newLon);

      await saveCustomerLocation(newLat, newLon);
      await reverseGeocodeAndSave(newLat, newLon);

      loadStores(newLat, newLon, activeCategory);
    },
    () => {},
    {
      enableHighAccuracy: true,
      maximumAge: 60000,
    }
  );
}

async function reverseGeocodeAndSave(lat, lon) {
  const userId = localStorage.getItem("userId");
  if (!userId) return;

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}`
    );

    const data = await res.json();
    const address = data.display_name;
    if (!address) return;

    await fetch("/api/save-user-address", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId,
        addressText: address,
      }),
    });
  } catch (err) {
    console.error("reverse geocode error", err);
  }
}

function hasMovedSignificantly(a, b, c, d) {
  return Math.abs(a - c) > 0.01 || Math.abs(b - d) > 0.01;
}

async function saveCustomerLocation(lat, lon) {
  const userId = localStorage.getItem("userId");
  if (!userId) return;

  try {
    await fetch("/api/save-location", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, lat, lon }),
    });
  } catch (err) {
    console.error("save location error", err);
  }
}

function getCategoryLabel(category) {
  const key = String(category || "").toLowerCase();
  return CATEGORY_LABELS[key] || "Selected Category";
}

function renderStoreCard(store) {
  const card = document.createElement("a");
  card.href = `/store.html?storeId=${store._id}`;
  card.className = "store-card";
  card.style.textDecoration = "none";
  card.style.color = "inherit";

  card.innerHTML = `
    <h3>${store.storeName}</h3>
    <p>${store.addressText?.fullAddress || ""}</p>
  `;

  return card;
}

function loadStores(lat, lon, category = "") {
  if (!lat || !lon) return;

  const requestId = ++activeRequestId;
  const notice = document.getElementById("locationNotice");
  const container = document.getElementById("storeContainer");
  if (!notice || !container) return;

  const normalizedCategory = String(category || "").trim().toLowerCase();
  const query = normalizedCategory
    ? `&category=${encodeURIComponent(normalizedCategory)}`
    : "";

  notice.textContent = normalizedCategory
    ? `Showing ${getCategoryLabel(normalizedCategory)} stores near you...`
    : "Loading nearby stores...";
  container.innerHTML = "<p>Loading stores...</p>";

  fetch(`/api/stores?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}${query}`)
    .then((res) => res.json())
    .then((data) => {
      if (requestId !== activeRequestId) return;

      container.innerHTML = "";
      const stores = data.stores || [];

      if (!stores.length) {
        container.innerHTML = normalizedCategory
          ? "<p>No stores yet for this category.</p>"
          : "<p>No nearby stores found.</p>";
        notice.textContent = normalizedCategory
          ? `${getCategoryLabel(normalizedCategory)}: no stores yet.`
          : "No nearby stores found.";
        return;
      }

      stores.forEach((store) => {
        container.appendChild(renderStoreCard(store));
      });

      notice.textContent = normalizedCategory
        ? `Showing ${stores.length} ${getCategoryLabel(normalizedCategory)} store(s) near you.`
        : `Showing ${stores.length} nearby store(s).`;
    })
    .catch((err) => {
      if (requestId !== activeRequestId) return;
      console.error("store load error", err);
      container.innerHTML = "<p>Failed to load stores.</p>";
      notice.textContent = "Could not load stores. Please try again.";
    });
}
