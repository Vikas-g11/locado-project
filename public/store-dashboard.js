(async function () {

  const storeId = localStorage.getItem("storeId");

  if (!storeId) {
    alert("Invalid Store Login");
    window.location.href = "/";
    return;
  }

  const productList = document.getElementById("productList");
  const storeNameEl = document.getElementById("storeName");
  const searchInput = document.getElementById("storeSearch");
  const sortSelect = document.getElementById("sortSelect");

  const statTotal = document.getElementById("statTotal");
  const statStock = document.getElementById("statStock");
  const statHidden = document.getElementById("statHidden");

  let allProducts = [];

  /* ==============================
     FETCH STORE INFO
  ============================== */

  try {
    const storeRes = await fetch("/api/stores");
    const storesJson = await storeRes.json();
    const store = storesJson.stores.find(s => s._id === storeId);

    if (store) storeNameEl.textContent = store.storeName;
  } catch (err) {
    console.error("Store fetch error:", err);
  }

  /* ==============================
     FETCH PRODUCTS
  ============================== */

  try {
    const res = await fetch(`/api/products?storeId=${storeId}`);
    const data = await res.json();
    allProducts = data.products || [];

    updateStats(allProducts);
    renderProducts(allProducts);
  } catch (err) {
    console.error("Product fetch error:", err);
  }

  /* ==============================
     UPDATE STATS
  ============================== */

  function updateStats(list) {
    statTotal.textContent = list.length;

    const totalStock = list.reduce((sum, p) => sum + (p.quantity || 0), 0);
    statStock.textContent = totalStock;

    const hiddenCount = list.filter(p => p.hidden).length;
    statHidden.textContent = hiddenCount;
  }

  /* ==============================
     RENDER PRODUCTS
  ============================== */

  function renderProducts(list) {

    productList.innerHTML = "";

    if (!list.length) {
      productList.innerHTML =
        "<p style='opacity:.6; padding:20px;'>No products found.</p>";
      return;
    }

    list.forEach(prod => {

      const card = document.createElement("div");
      card.className = "prod-card";

      if (prod.hidden) {
        card.classList.add("hidden-card");
      }

      card.innerHTML = `
        <img src="${prod.images?.[0] || prod.imageUrl}" class="prod-img">

        <p class="prod-title">${prod.name}</p>
        <p class="prod-meta">Price: ₹${prod.price}</p>
        <p class="prod-meta">Stock: ${prod.quantity || 0}</p>

        ${prod.quantity < 5 ? 
          `<p class="low-stock">Low Stock</p>` 
          : ""}

        <div class="btn-row">
          <button class="btn-small btn-stock">Update Stock</button>

<button class="btn-small btn-hide">
  ${prod.hidden ? "Unhide" : "Hide"}
</button>

<button class="btn-small btn-delete">Delete</button>
        </div>
      `;

      /* ---------- BUTTON ACTIONS ---------- */

      // Update Stock
      card.querySelector(".btn-stock").onclick = async () => {
        let q = prompt("Enter new stock quantity:", prod.quantity);
        if (q === null) return;

        await fetch(`/api/products/${prod._id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ quantity: Number(q) })
        });

        location.reload();
      };

      // Delete Product
      card.querySelector(".btn-delete").onclick = async () => {
        if (!confirm(`Delete "${prod.name}" permanently?`)) return;

        await fetch(`/api/products/${prod._id}`, {
          method: "DELETE"
        });

        location.reload();
      };

      // Hide / Unhide
      card.querySelector(".btn-hide").onclick = async () => {
        await fetch(`/api/products/${prod._id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ hidden: !prod.hidden })
        });

        location.reload();
      };

      productList.appendChild(card);
    });
  }

  /* ==============================
     SEARCH (STORE ONLY)
  ============================== */

  /* ==============================
   SMART PRODUCT SEARCH
============================== */

if (searchInput) {

  // Converts different spellings/formats into
  // one comparable search value.
  function normalizeSearch(value) {
    return String(value || "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
  }


  searchInput.addEventListener("input", (e) => {

    const searchValue = normalizeSearch(e.target.value);

    // If search box is empty, show everything
    if (!searchValue) {
      updateStats(allProducts);
      renderProducts(allProducts);
      return;
    }


    const filtered = allProducts.filter((product) => {

      const productName = normalizeSearch(product.name);

      return productName.includes(searchValue);
    });


    updateStats(filtered);
    renderProducts(filtered);

  });

}

  /* ==============================
     SORTING
  ============================== */

  if (sortSelect) {
    sortSelect.addEventListener("change", (e) => {

      let sorted = [...allProducts];

      switch (e.target.value) {

        case "priceLow":
          sorted.sort((a, b) => a.price - b.price);
          break;

        case "priceHigh":
          sorted.sort((a, b) => b.price - a.price);
          break;

        case "stockLow":
          sorted.sort((a, b) =>
            (a.quantity || 0) - (b.quantity || 0)
          );
          break;

        default:
          sorted.sort((a, b) =>
            new Date(b.createdAt) - new Date(a.createdAt)
          );
      }

      renderProducts(sorted);
    });
  }

  /* ==============================
     ADD PRODUCT BUTTON
  ============================== */

  document.getElementById("addProductBtn").onclick = () => {
    window.location.href = "/addproduct.html";
  };

  /* ==============================
     DELETE STORE
  ============================== */

  const deleteStoreBtn = document.getElementById("deleteStoreBtn");

  deleteStoreBtn?.addEventListener("click", async () => {

    const confirmDelete = confirm(
      "Remove Store?\n\nThis will permanently delete your store, all products, and all uploaded images. This action cannot be undone.\n\nContinue?"
    );

    if (!confirmDelete) return;

    try {

      const res = await fetch(`/api/store/${storeId}`, {
        method: "DELETE"
      });

      const data = await res.json();

      if (!data.ok) {
        alert(data.message || "Failed to delete store.");
        return;
      }

      alert("Store deleted successfully.");
      localStorage.removeItem("storeId");
      window.location.href = "/";

    } catch (err) {
      console.error("Delete store error:", err);
      alert("Network error. Try again.");
    }

  });

})();
