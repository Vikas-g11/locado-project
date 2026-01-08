// store-products.js
(async function () {
  console.log("store-products.js running…");

  const qs = new URLSearchParams(window.location.search);
  let storeId = qs.get("storeId") || localStorage.getItem("storeId");

  if (!storeId) {
    alert("No store selected. Redirecting to home.");
    window.location.href = "/";
    return;
  }

  const storeNameEl = document.getElementById("storeName");
  const storeAddrEl = document.getElementById("storeAddress");
  const grid = document.getElementById("productsGrid");
  const emptyMsg = document.getElementById("emptyMsg");

  function escapeHtml(s) {
    return String(s || "").replace(/[&<>"']/g, m => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[m]));
  }

  function getProductImage(prod) {
    return (
      (prod.images && prod.images[0]) ||
      prod.imageUrl ||
      prod.image ||
      "/placeholder.png"
    );
  }

  // SINGLE, CORRECT CARD FUNCTION
  function renderCard(prod) {
    const div = document.createElement("div");
    div.className = "product-card";

    div.innerHTML = `
      <div class="img-box">
        <img
          src="${getProductImage(prod)}"
          class="product-thumb"
          alt="${escapeHtml(prod.name || "product")}"
        />
      </div>

      <p class="product-title">${escapeHtml(prod.name || "Unnamed")}</p>
      <p class="product-meta">₹ ${prod.price || "-"}</p>
    `;

    div.addEventListener("click", () => {
      window.location.href = "/product.html?productId=" + prod._id;
    });

    return div;
  }

  try {
    // Load store details
    const storesRes = await fetch("/api/stores");
    const storeJson = await storesRes.json();

    const storeObj = (storeJson.stores || [])
      .find(s => String(s._id || s.id) === String(storeId));

    if (storeObj) {
      storeNameEl.textContent = storeObj.storeName || "Store";
      storeAddrEl.textContent = storeObj.address || "Location not added";

      const storeContactEl = document.getElementById("storeContact");
      if (storeContactEl) {
        storeContactEl.textContent =
          storeObj.contact ? `Contact: ${storeObj.contact}` : "";
      }
    }

    // Load products for that store
    const prodRes = await fetch(`/api/products?storeId=${encodeURIComponent(storeId)}`);
    const prodJson = await prodRes.json();
    const products = prodJson.products || [];

    if (!products.length) {
      emptyMsg.style.display = "block";
      return;
    }

    emptyMsg.style.display = "none";
    grid.innerHTML = "";

    products.forEach(prod => grid.appendChild(renderCard(prod)));

  } catch (err) {
    console.error("store page error", err);
    emptyMsg.style.display = "block";
    emptyMsg.textContent = "Could not load products. Try again later.";
  }
})();
