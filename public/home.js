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
    "/placeholder.png"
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
      storeContainer.innerHTML = "<p>No nearby stores found.</p>";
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
