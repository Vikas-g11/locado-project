(async function() {

  const qs = new URLSearchParams(location.search);
  const storeId = qs.get("storeId");

  if (!storeId) {
    alert("Invalid Store Login");
    window.location.href = "/";
    return;
  }

  const productList = document.getElementById("productList");
  const storeNameEl = document.getElementById("storeName");

  // Fetch store info
  const storeRes = await fetch("/api/stores");
  const storesJson = await storeRes.json();
  const store = storesJson.stores.find(s => s._id === storeId);

  if (store) storeNameEl.textContent = store.storeName;

  // Fetch products
  const res = await fetch(`/api/products?storeId=${storeId}`);
  const data = await res.json();
  const products = data.products || [];

  productList.innerHTML = "";

  products.forEach(prod => {
    const card = document.createElement("div");
    card.className = "prod-card";

    card.innerHTML = `
      <img src="${prod.images?.[0] || prod.imageUrl}" class="prod-img">

      <p class="prod-title">${prod.name}</p>
      <p class="prod-meta">Price: ₹${prod.price}</p>
      <p class="prod-meta">Stock: ${prod.quantity || 0}</p>

      <div class="btn-row">
        <button class="btn-small btn-stock">Update Stock</button>
        <button class="btn-small btn-edit">Edit Product</button>
        <button class="btn-small btn-hide">${prod.hidden ? "Unhide" : "Hide"} Product</button>
        <button class="btn-small btn-delete">Delete Product</button>
      </div>
    `;

    /* --- BUTTON FUNCTIONS --- */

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

    // Delete
    card.querySelector(".btn-delete").onclick = async () => {
      if (!confirm("Delete this product permanently?")) return;

      await fetch(`/api/products/${prod._id}`, { method: "DELETE" });
      location.reload();
    };

    // Hide / Unhide product
    card.querySelector(".btn-hide").onclick = async () => {
      await fetch(`/api/products/${prod._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hidden: !prod.hidden })
      });
      location.reload();
    };

    // Edit Product (redirect)
    card.querySelector(".btn-edit").onclick = () => {
      window.location.href = `/edit-product.html?id=${prod._id}`;
    };

    productList.appendChild(card);
  });

  // Add product
  document.getElementById("addProductBtn").onclick = () => {
    window.location.href = `/addproduct.html?storeId=${storeId}`;
  };

})();
