// home.js
console.log("home.js loaded");

// ------------- helpers -------------
function escapeHtml(str) {
  return String(str || "").replace(/[&<>"']/g, m => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[m]));
}

function getProductImage(p) {
  return (
    (p.images && p.images[0]) ||
    p.imageUrl ||
    p.image ||
    "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA0MDAgNTAwIj48cmVjdCB3aWR0aD0iNDAwIiBoZWlnaHQ9IjUwMCIgZmlsbD0iI0YzRjRGNiIvPjxnIHRyYW5zZm9ybT0idHJhbnNsYXRlKDIwMCwyMzApIiBmaWxsPSIjRDFENURCIj48cGF0aCBkPSJNLTQwIC01MCBoODAgYTEwIDEwIDAgMCAxIDEwIDEwIHY3MCBhMTAgMTAgMCAwIDEgLTEwIDEwIGgtODAgYTEwIDEwIDAgMCAxIC0xMCAtMTAgdi03MCBhMTAgMTAgMCAwIDEgMTAgLTEwIHoiIGZpbGw9Im5vbmUiIHN0cm9rZT0iI0QxRDVEQiIgc3Ryb2tlLXdpZHRoPSI2Ii8+PGNpcmNsZSBjeD0iLTE4IiBjeT0iLTI1IiByPSI4Ii8+PHBhdGggZD0iTS00MCAyMCBsMjUgLTI1IDE1IDE1IDI1IC0zMCAyNSAzMCB2MjAgaC05MCB6Ii8+PC9nPjx0ZXh0IHg9IjIwMCIgeT0iMzMwIiBmb250LWZhbWlseT0iQXJpYWwsIHNhbnMtc2VyaWYiIGZvbnQtc2l6ZT0iMTYiIGZpbGw9IiM5Q0EzQUYiIHRleHQtYW5jaG9yPSJtaWRkbGUiPkltYWdlIHVuYXZhaWxhYmxlPC90ZXh0Pjwvc3ZnPg=="
  );
}

// ------------- SEARCH LOGIC -------------
const searchInput   = document.getElementById("searchInput");
const searchBtn     = document.getElementById("searchBtn");
const searchSection = document.getElementById("searchSection");
const resultsBox    = document.getElementById("productResults");

async function runSearch() {
  const query = searchInput.value.trim();
  if (!query) {
    // if box is empty, hide search results
    searchSection.style.display = "none";
    resultsBox.innerHTML = "";
    return;
  }

  searchSection.style.display = "block";
  resultsBox.innerHTML = "<p>Searching...</p>";

  try {
    // hit backend search API – make sure your route reads `req.query.q`
    const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
    const data = await res.json();

    const products = data.products || [];
    resultsBox.innerHTML = "";

    if (!products.length) {
      resultsBox.innerHTML = "<p>No matching items found.</p>";
      return;
    }

    products.forEach(p => {
      const card = document.createElement("div");
      card.className = "product-card";

      card.innerHTML = `
        <div class="img-box">
          <img
            src="${getProductImage(p)}"
            class="product-thumb"
            alt="${escapeHtml(p.name || "Product")}"
          />
        </div>
        <p class="product-title">${escapeHtml(p.name || "Unnamed")}</p>
        <p class="product-meta">₹ ${p.price || "-"}</p>
      `;

      card.addEventListener("click", () => {
        window.location.href = `/product.html?productId=${p._id}`;
      });

      resultsBox.appendChild(card);
    });
  } catch (err) {
    console.error("Search error:", err);
    resultsBox.innerHTML = "<p>Something went wrong while searching.</p>";
  }
}

// attach events
if (searchInput && searchBtn) {
  searchBtn.addEventListener("click", runSearch);

  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      runSearch();
    }
  });
}

// ------------- NEARBY STORES BUTTON (optional) -------------
const findBtn = document.getElementById("findBtn");
const storeContainer = document.getElementById("storeContainer");
const locationNotice = document.getElementById("locationNotice");

const CATEGORY_LABELS = {
  "": "stores",
  all: "stores",
  men: "Men's Wear",
  women: "Women's Wear",
  kids: "Kids Wear",
  winter: "Winter Wear",
  accessories: "Accessories",
};

function renderEmptyState(categoryValue) {
  const label = CATEGORY_LABELS[categoryValue] ?? "stores";
  const message =
    categoryValue && categoryValue !== "all"
      ? `No ${label} stores found near your location.`
      : "No stores found near your location.";

  storeContainer.innerHTML = `
    <div class="empty-state">
      <svg class="empty-state-icon" viewBox="0 0 24 24" width="48" height="48" fill="none" aria-hidden="true">
        <path d="M4 9.5 12 4l8 5.5V19a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1V9.5Z"
          stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
        <path d="M9.5 12h5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
      </svg>
      <p class="empty-state-text">${message}</p>
    </div>
  `;
}

function renderStoreCard(store) {
  const a = document.createElement("a");
  a.className = "store-card";
  a.href = `/store.html?storeId=${store._id}`;
  a.style.textDecoration = "none";
  a.style.color = "inherit";

  a.innerHTML = `
    <h3>${escapeHtml(store.storeName || "Store")}</h3>
    <p>${escapeHtml(store.address || "Location not added")}</p>
  `;

  a.addEventListener("click", () => {
    localStorage.setItem("storeId", store._id);
  });

  return a;
}

async function loadNearbyStores(lat, lon) {
  try {
    const res = await fetch(`/api/stores?lat=${lat}&lon=${lon}`);
    const data = await res.json();
    const stores = data.stores || [];

    storeContainer.innerHTML = "";

    if (!stores.length) {
      renderEmptyState("");
      return;
    }

    stores.forEach(s => {
      storeContainer.appendChild(renderStoreCard(s));
    });
  } catch (err) {
    console.error("loadNearbyStores error:", err);
    storeContainer.innerHTML = "<p>Failed to load stores.</p>";
  }
}

if (findBtn) {
  findBtn.addEventListener("click", () => {
    if (!navigator.geolocation) {
      locationNotice.textContent = "Geolocation not supported.";
      return;
    }

    locationNotice.textContent = "📍 Requesting location...";

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        locationNotice.textContent = "📍 Location detected. Loading nearby stores…";
        loadNearbyStores(latitude, longitude);
      },
      () => {
        locationNotice.textContent = "⚠ Please allow location to view nearby stores.";
      }
    );
  });
}
// ---------------- CATEGORY BUTTONS LOGIC ----------------
document.addEventListener("DOMContentLoaded", () => {
  const catButtons = document.querySelectorAll(".cat-box[data-category]");
  if (!catButtons.length) return;

  catButtons.forEach((btn) => {
    btn.addEventListener("click", async () => {
      const category = btn.dataset.category;

      // highlight active
      catButtons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");

      // must use saved location (your location.js already saves it)
      const lat = localStorage.getItem("userLat");
      const lon = localStorage.getItem("userLon");

      if (!lat || !lon) {
        alert("📍 Please allow location access first.");
        return;
      }

      // load stores based on location + category
      try {
        const label = CATEGORY_LABELS[category] ?? "stores";
        locationNotice.textContent = `📍 Showing ${label} near you...`;
        storeContainer.innerHTML = "<p>Loading stores...</p>";

        let url = `/api/stores?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`;
        if (category) {
          url += `&category=${encodeURIComponent(category)}`;
        }

        const res = await fetch(url);
        const data = await res.json();
        const stores = data.stores || [];

        storeContainer.innerHTML = "";

        if (!stores.length) {
          renderEmptyState(category);
          return;
        }

        stores.forEach((s) => {
          storeContainer.appendChild(renderStoreCard(s));
        });
      } catch (err) {
        console.error("category filter error:", err);
        storeContainer.innerHTML = "<p>Failed to load stores.</p>";
      }
    });
  });
});
