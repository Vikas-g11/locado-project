console.log("product.js loaded");

// -------------------------
// Get productId from URL
// -------------------------
function getProductId() {
  const params = new URLSearchParams(window.location.search);
  return params.get("productId");
}

const productId = getProductId();

if (!productId) {
  alert("No product selected.");
  history.back();
}

// -------------------------
// DOM ELEMENTS
// -------------------------
const imgEl  = document.getElementById("productImage");
const nameEl = document.getElementById("productName");
const designEl = document.getElementById("productDesign");
const priceEl = document.getElementById("productPrice");
const colorText = document.getElementById("productColor");
const sizesText = document.getElementById("productSizes");
const fabricEl = document.getElementById("productFabric");
const descEl   = document.getElementById("productDescription");

const mrpEl  = document.getElementById("mrpValue");
const saveEl = document.getElementById("saveAmount");

const thumbBox = document.getElementById("thumbs");
const sizeButtonsBox = document.getElementById("sizeButtons");
const colorDotEl = document.getElementById("colorDot");

// seller
const sellerCardEl    = document.getElementById("sellerCard");
const sellerNameEl    = document.getElementById("sellerName");
const sellerOwnerEl   = document.getElementById("sellerOwner");
const sellerContactEl = document.getElementById("sellerContact");
const sellerAddrEl    = document.getElementById("sellerAddress");

// ---------------------------------------------------
// FIXED FUNCTION → Always pick correct first image
// ---------------------------------------------------
function getPrimaryImage(p) {
  const list = [
    ...(p.images || []),
    ...(p.photos || []),
    p.imageUrl,
    p.image
  ].filter(Boolean);

  return list.length ? list[0] : "/placeholder.png";
}

// -------------------------
// LOAD PRODUCT
// -------------------------
async function loadProduct() {
  try {
    const res = await fetch(`/api/product?id=${productId}`);
    const data = await res.json();
    const p = data.product || data;

    // Set the REAL primary image (red tshirt will show)
    imgEl.src = getPrimaryImage(p);

    // Text fields
    nameEl.textContent   = p.name || "Product";
    designEl.textContent = p.designName || "";
    priceEl.textContent  = p.price || "-";
    colorText.textContent = p.color || "—";
    sizesText.textContent = p.sizes?.join(", ") || "Not specified";
    fabricEl.textContent = p.fabric || "Not specified";
    descEl.textContent   = p.description || "No description available.";

    // MRP logic
    const priceNum = Number(p.price || 0);
    if (priceNum > 0) {
      const mrp = p.mrp ? Number(p.mrp) : Math.round(priceNum * 1.25);
      const diff = mrp - priceNum;

      mrpEl.textContent  = `₹${mrp}`;
      saveEl.textContent = diff > 0 ? `₹${diff}` : "₹0";
    } else {
      mrpEl.textContent  = "₹0";
      saveEl.textContent = "₹0";
    }

    loadThumbnails(p);
    renderSizes(p.sizes);
    setColorDot(p.color);

    if (p.storeId) {
      loadSellerInfo(p.storeId);
    }

  } catch (err) {
    console.error("Product loading error:", err);
    alert("Failed to load product details.");
  }
}

loadProduct();

// -------------------------
// THUMBNAILS
// -------------------------
function loadThumbnails(p) {
  if (!thumbBox) return;

  const imgs = [
    ...(p.images || []),
    ...(p.photos || [])
  ];

  thumbBox.innerHTML = "";

  imgs.forEach(src => {
    const t = document.createElement("img");
    t.src = src;
    t.className = "thumb-img";
    t.onclick = () => imgEl.src = src;
    thumbBox.appendChild(t);
  });
}

// -------------------------
// SIZE BUTTONS
// -------------------------
function renderSizes(sizes) {
  if (!sizeButtonsBox) return;

  const list = Array.isArray(sizes) ? sizes : [];
  sizeButtonsBox.innerHTML = "";

  if (!list.length) {
    sizeButtonsBox.textContent = "Not specified";
    return;
  }

  list.forEach(size => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "size-chip";
    btn.textContent = size;

    btn.addEventListener("click", () => {
      document.querySelectorAll(".size-chip")
        .forEach(b => b.classList.remove("selected"));
      btn.classList.add("selected");
    });

    sizeButtonsBox.appendChild(btn);
  });
}

// -------------------------
// COLOR DOT
// -------------------------
function setColorDot(color) {
  if (!color) {
    colorDotEl.style.background = "#ddd";
    return;
  }
  colorDotEl.style.background = color;
}

// -------------------------
// SELLER INFO
// -------------------------
async function loadSellerInfo(storeId) {
  try {
    const res = await fetch("/api/stores");
    const data = await res.json();
    const stores = data.stores || [];
    const store = stores.find(s => String(s._id) === String(storeId));

    if (!store) return;

    sellerNameEl.textContent  = store.storeName || "Store";
    sellerOwnerEl.textContent = store.ownerName ? `Owner: ${store.ownerName}` : "";
    sellerContactEl.textContent = store.contact ? `Contact: ${store.contact}` : "";
    sellerAddrEl.textContent  = store.address || store.locFull || "";

    sellerCardEl.classList.remove("hidden");

  } catch (err) {
    console.error("Seller info error:", err);
  }
}

// -------------------------
// BUTTONS (PLACEHOLDERS)
// -------------------------
document.getElementById("checkAvailBtn").addEventListener("click", () => {
  alert("Store will confirm availability soon.");
});

document.getElementById("addCartBtn").addEventListener("click", () => {
  alert("Cart will be added in the next update.");
});
