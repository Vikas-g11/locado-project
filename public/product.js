/* =========================================================
   ASHVIDHA PRODUCT PAGE
   ========================================================= */

console.log("ASHVIDHA product page loaded");


/* =========================================================
   URL
   ========================================================= */

const params = new URLSearchParams(
  window.location.search
);

const productId = params.get("productId");


/* =========================================================
   DOM
   ========================================================= */

const loadingEl =
  document.getElementById("productLoading");

const errorEl =
  document.getElementById("productError");

const errorTextEl =
  document.getElementById("productErrorText");

const contentEl =
  document.getElementById("productContent");


const imgEl =
  document.getElementById("productImage");

const nameEl =
  document.getElementById("productName");

const designEl =
  document.getElementById("productDesign");

const priceEl =
  document.getElementById("productPrice");

const mrpEl =
  document.getElementById("productMrp");


const colorBlockEl =
  document.getElementById("colorBlock");

const colorTextEl =
  document.getElementById("productColor");

const colorLabelEl =
  document.getElementById("colorLabel");

const colorDotEl =
  document.getElementById("colorDot");


const sizeBlockEl =
  document.getElementById("sizeBlock");

const sizesTextEl =
  document.getElementById("productSizes");

const fabricEl =
  document.getElementById("productFabric");

const descriptionCardEl =
  document.getElementById("descriptionCard");

const descEl =
  document.getElementById("productDescription");


const thumbBox =
  document.getElementById("thumbs");

const imageCounterEl =
  document.getElementById("imageCounter");

const sizeButtonsBox =
  document.getElementById("sizeButtons");

const selectedSizeLabel =
  document.getElementById("selectedSizeLabel");


const sellerCardEl =
  document.getElementById("storeInfoBox");

const sellerNameEl =
  document.getElementById("sellerName");

const sellerContactEl =
  document.getElementById("sellerContact");

const sellerAddrEl =
  document.getElementById("sellerAddress");

const viewStoreBtn =
  document.getElementById("viewStoreBtn");

const directionsBtn =
  document.getElementById("directionsBtn");


const checkAvailBtn =
  document.getElementById("checkAvailBtn");

const addWishlistBtn =
  document.getElementById("addWishlistBtn");


const similarProductsEl =
  document.getElementById("similarProducts");


/* SEARCH */

const searchOverlay =
  document.getElementById("searchOverlay");

const navSearchBtn =
  document.getElementById("navSearchBtn");

const closeSearchBtn =
  document.getElementById("closeSearchBtn");

const searchForm =
  document.getElementById("productSearchForm");

const searchInput =
  document.getElementById("productSearchInput");


/* =========================================================
   STATE
   ========================================================= */

let currentProduct = null;

let currentStore = null;

let selectedSize = null;

let currentImageIndex = 0;


/* =========================================================
   DEFAULT IMAGE ROTATION
   =========================================================

   Your current uploaded clothing image is sideways.

   Therefore the default is 90 degrees.

   Future products can override this by having:

       imageRotation: 0

   or

       imageRotation: 90

   or

       imageRotation: 180

   or

       imageRotation: 270

   This means we are NOT permanently locking
   every future product to 90 degrees.
   ========================================================= */

const DEFAULT_IMAGE_ROTATION = 0;


/* =========================================================
   FALLBACK IMAGE
   ========================================================= */

const FALLBACK_IMAGE =
  "data:image/svg+xml;base64," +
  "PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA0MDAgNTAwIj48cmVjdCB3aWR0aD0iNDAwIiBoZWlnaHQ9IjUwMCIgZmlsbD0iI0YxRjFFRSIvPjx0ZXh0IHg9IjIwMCIgeT0iMjUwIiBmb250LWZhbWlseT0iQXJpYWwsIHNhbnMtc2VyaWYiIGZvbnQtc2l6ZT0iMTYiIGZpbGw9IiM2ODcxN0QiIHRleHQtYW5jaG9yPSJtaWRkbGUiPkltYWdlIHVuYXZhaWxhYmxlPC90ZXh0Pjwvc3ZnPg==";


/* =========================================================
   TEXT HELPERS
   ========================================================= */

function safeText(value) {

  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}


function normalize(value) {

  return String(value ?? "")
    .trim()
    .toLowerCase();
}


/*
   Automatically makes store-owner entered text
   customer-friendly.

   Example:

   "cotton t shirt"
   ->
   "Cotton T Shirt"
*/

function titleCase(value) {

  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(
      /\b([a-z])/g,
      (match) => match.toUpperCase()
    );
}


function tokenize(value) {

  return normalize(value)
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(
      (word) => word.length > 2
    );
}


function toNumber(value) {

  const number = Number(value);

  return Number.isFinite(number)
    ? number
    : null;
}


function formatPrice(value) {

  const number = toNumber(value);

  if (number === null) {
    return "₹—";
  }

  return new Intl.NumberFormat(
    "en-IN",
    {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }
  ).format(number);
}


/* =========================================================
   IMAGE HELPERS
   ========================================================= */

function getProductImages(product) {

  return [
    ...(Array.isArray(product?.images)
      ? product.images
      : []),

    product?.imageUrl,

    product?.image,
  ].filter(Boolean);
}


function getPrimaryImage(product) {

  return (
    getProductImages(product)[0] ||
    FALLBACK_IMAGE
  );
}


/*
   Gets rotation from product data.

   If no rotation is stored yet,
   current project defaults to 90 degrees.
*/

function getImageRotation(product) {

  const value =
    product?.imageRotation ??
    product?.rotation;

  const numeric =
    Number(value);

  if (
    Number.isFinite(numeric)
  ) {

    return numeric;

  }

  return DEFAULT_IMAGE_ROTATION;
}


/*
   Apply rotation to the MAIN image.
*/

function applyMainImageRotation() {

  if (!imgEl || !currentProduct) {
    return;
  }

  const rotation =
    getImageRotation(currentProduct);

  imgEl.style.setProperty(
    "--product-image-rotation",
    `${rotation}deg`
  );
}


/*
   Apply rotation to thumbnails.

   Same product rotation is used so the
   thumbnail doesn't appear sideways while
   the main image is straight.
*/

function applyThumbnailRotation(
  thumb,
  rotation
) {

  thumb.style.setProperty(
    "--product-thumb-rotation",
    `${rotation}deg`
  );
}


/*
   Apply rotation to similar product cards.

   If another product contains imageRotation,
   use that value.

   Otherwise keep similar cards neutral.
*/

function getSimilarRotation(product) {

  const value =
    product?.imageRotation ??
    product?.rotation;

  const numeric =
    Number(value);

  if (
    Number.isFinite(numeric)
  ) {

    return numeric;

  }

  return 0;
}


/* =========================================================
   SET MAIN IMAGE
   ========================================================= */

function setProductImage(
  src,
  index = 0
) {

  if (!imgEl) {
    return;
  }

  imgEl.src =
    src || FALLBACK_IMAGE;

  currentImageIndex =
    index;

  applyMainImageRotation();


  document
    .querySelectorAll(".thumb-img")
    .forEach(
      (thumb, i) => {

        thumb.classList.toggle(
          "active",
          i === index
        );

      }
    );


  if (imageCounterEl) {

    const count =
      getProductImages(
        currentProduct || {}
      ).length;

    imageCounterEl.textContent =
      count > 1
        ? `${index + 1} / ${count}`
        : "";

  }
}


/* =========================================================
   THUMBNAILS
   ========================================================= */

function renderThumbnails(
  images
) {

  if (!thumbBox) {
    return;
  }

  thumbBox.innerHTML = "";


  if (!images.length) {

    if (imageCounterEl) {
      imageCounterEl.textContent = "";
    }

    return;
  }


  const rotation =
    getImageRotation(
      currentProduct
    );


  images.forEach(
    (src, index) => {

      const thumb =
        document.createElement(
          "img"
        );


      thumb.src = src;

      thumb.alt =
        `${titleCase(
          currentProduct?.name ||
          "Product"
        )} image ${index + 1}`;


      thumb.className =
        `thumb-img${
          index === 0
            ? " active"
            : ""
        }`;


      thumb.loading =
        "lazy";

      thumb.decoding =
        "async";


      applyThumbnailRotation(
        thumb,
        rotation
      );


      thumb.addEventListener(
        "click",
        () => {

          setProductImage(
            src,
            index
          );

        }
      );


      thumb.addEventListener(
        "error",
        () => {

          thumb.src =
            FALLBACK_IMAGE;

          thumb.style.transform =
            "none";

        }
      );


      thumbBox.appendChild(
        thumb
      );

    }
  );


  if (imageCounterEl) {

    imageCounterEl.textContent =
      images.length > 1
        ? `1 / ${images.length}`
        : "";

  }
}


/* =========================================================
   ADDRESS CLEANING
   ========================================================= */

function cleanAddress(store) {

  const area =
    store?.addressText?.area ||
    "";

  const road =
    store?.addressText?.road ||
    "";


  const parts = [
    area,
    road
  ]
    .map(
      (item) =>
        titleCase(item)
    )
    .filter(Boolean);


  if (parts.length) {

    return parts
      .slice(0, 2)
      .join(", ");

  }


  const full =
    store?.addressText
      ?.fullAddress ||
    "";


  if (!full) {

    return "Location not available";

  }


  const pieces =
    full
      .split(",")
      .map(
        (part) =>
          part.trim()
      )
      .filter(Boolean);


  return titleCase(
    pieces
      .slice(0, 2)
      .join(", ")
  );
}


/* =========================================================
   RECENTLY VIEWED
   ========================================================= */

function saveRecentlyViewed(
  product
) {

  try {

    const key =
      "ashvidha_recently_viewed";


    let viewed =
      JSON.parse(
        localStorage.getItem(key) ||
        "[]"
      );


    viewed =
      viewed.filter(
        (item) =>
          item.productId !==
          String(product._id)
      );


    viewed.unshift({

      productId:
        String(product._id),

      name:
        product.name,

      price:
        product.price,

      image:
        getPrimaryImage(product),

    });


    localStorage.setItem(
      key,
      JSON.stringify(
        viewed.slice(0, 5)
      )
    );

  } catch (err) {

    console.warn(
      "Recently viewed could not be saved:",
      err
    );

  }
}


/* =========================================================
   ERROR
   ========================================================= */

function showError(
  message
) {

  loadingEl?.classList.add(
    "hidden"
  );

  contentEl?.classList.add(
    "hidden"
  );

  errorEl?.classList.remove(
    "hidden"
  );


  if (errorTextEl) {

    errorTextEl.textContent =
      message ||
      "We couldn't load this product.";

  }
}


/* =========================================================
   LOAD PRODUCT
   ========================================================= */

async function loadProduct() {

  if (!productId) {

    showError(
      "No product was selected."
    );

    return;
  }


  try {

    const response =
      await fetch(
        `/api/product?id=${encodeURIComponent(
          productId
        )}`,
        {
          headers: {
            Accept:
              "application/json",
          },
        }
      );


    if (!response.ok) {

      throw new Error(
        `Product request failed (${response.status})`
      );

    }


    const data =
      await response.json();


    const product =
      data?.product;


    if (!product) {

      showError(
        "This product could not be found."
      );

      return;
    }


    currentProduct =
      product;


    renderProduct(
      product
    );


    loadingEl?.classList.add(
      "hidden"
    );

    errorEl?.classList.add(
      "hidden"
    );

    contentEl?.classList.remove(
      "hidden"
    );


    saveRecentlyViewed(
      product
    );


    if (product.storeId) {

      await loadSellerInfo(
        product.storeId
      );

    }


    loadSimilarProducts(
      product
    ).catch(
      (err) => {

        console.error(
          "Similar-products error:",
          err
        );

      }
    );

  } catch (err) {

    console.error(
      "Product load error:",
      err
    );


    showError(
      "We couldn't load this product. Please try again."
    );

  }
}


/* =========================================================
   RENDER PRODUCT
   ========================================================= */

function renderProduct(
  product
) {

  const images =
    getProductImages(
      product
    );


  setProductImage(
    getPrimaryImage(product),
    0
  );


  renderThumbnails(
    images
  );


  /* NAME */

  nameEl.textContent =
    titleCase(
      product.name ||
      "Product"
    );


  /* DESIGN */

  const designName =
    product.designName ||
    "";


  if (designName) {

    designEl.textContent =
      titleCase(
        designName
      );

    designEl.classList.remove(
      "hidden"
    );

  } else {

    designEl.classList.add(
      "hidden"
    );

  }


  /* PRICE */

  priceEl.textContent =
    formatPrice(
      product.price
    );


  /* MRP */

  const mrp =
    toNumber(
      product.mrp
    );

  const price =
    toNumber(
      product.price
    );


  if (
    mrp !== null &&
    price !== null &&
    mrp > price
  ) {

    mrpEl.textContent =
      formatPrice(mrp);

    mrpEl.classList.remove(
      "hidden"
    );

  } else {

    mrpEl.classList.add(
      "hidden"
    );

  }


  /* COLOR */

  const color =
    String(
      product.color || ""
    ).trim();


  if (color) {

    colorTextEl.textContent =
      titleCase(color);

    colorLabelEl.textContent =
      titleCase(color);

    setColorDot(
      color
    );

    colorBlockEl.classList.remove(
      "hidden"
    );

  } else {

    colorBlockEl.classList.add(
      "hidden"
    );

  }


  /* SIZE */

  const sizes =
    Array.isArray(
      product.sizes
    )
      ? product.sizes.filter(Boolean)
      : [];


  renderSizes(
    sizes
  );


  /* FABRIC */

  const fabric =
    String(
      product.fabric || ""
    ).trim();


  fabricEl.textContent =
    fabric
      ? titleCase(fabric)
      : "Not specified";


  /* SIZES SUMMARY */

  sizesTextEl.textContent =
    sizes.length
      ? sizes
          .map(
            (size) =>
              titleCase(size)
          )
          .join(", ")
      : "Not specified";


  /* DESCRIPTION */

  const description =
    product.description ||
    product.desc ||
    "";


  if (
    description.trim()
  ) {

    descEl.textContent =
      titleCase(
        description
      );

    descriptionCardEl.classList.remove(
      "hidden"
    );

  } else {

    descriptionCardEl.classList.add(
      "hidden"
    );

  }
}


/* =========================================================
   SIZES
   ========================================================= */

function renderSizes(
  sizes
) {

  if (!sizeButtonsBox) {
    return;
  }


  sizeButtonsBox.innerHTML = "";

  selectedSize =
    null;


  if (!sizes.length) {

    sizeBlockEl.classList.add(
      "hidden"
    );

    return;
  }


  sizeBlockEl.classList.remove(
    "hidden"
  );


  selectedSizeLabel.textContent =
    "Select a size";


  sizes.forEach(
    (size) => {

      const button =
        document.createElement(
          "button"
        );


      button.type =
        "button";

      button.className =
        "size-chip";

      button.textContent =
        titleCase(size);


      button.addEventListener(
        "click",
        () => {

          selectedSize =
            size;


          document
            .querySelectorAll(
              ".size-chip"
            )
            .forEach(
              (item) => {

                item.classList.remove(
                  "selected"
                );

              }
            );


          button.classList.add(
            "selected"
          );


          selectedSizeLabel.textContent =
            `Selected: ${titleCase(
              size
            )}`;

        }
      );


      sizeButtonsBox.appendChild(
        button
      );

    }
  );
}


/* =========================================================
   COLOR
   ========================================================= */

function setColorDot(
  color
) {

  const normalizedColor =
    normalize(color);


  const colorMap = {

    black: "#171717",

    white: "#ffffff",

    cream: "#f5e9cf",

    beige: "#d8c3a5",

    brown: "#795548",

    red: "#c62828",

    maroon: "#800000",

    blue: "#3567a9",

    navy: "#172a46",

    green: "#4f7d5b",

    olive: "#777c43",

    yellow: "#d8b632",

    orange: "#e56f3d",

    pink: "#d987a4",

    purple: "#7d5a91",

    grey: "#858585",

    gray: "#858585",

  };


  colorDotEl.style.background =
    colorMap[
      normalizedColor
    ] ||
    color ||
    "#ddd";
}


/* =========================================================
   STORE
   ========================================================= */

async function loadSellerInfo(
  storeId
) {

  try {

    const response =
      await fetch(
        "/api/stores",
        {
          headers: {
            Accept:
              "application/json",
          },
        }
      );


    if (!response.ok) {
      return;
    }


    const data =
      await response.json();


    const stores =
      Array.isArray(
        data?.stores
      )
        ? data.stores
        : [];


    const store =
      stores.find(
        (item) =>
          String(item._id) ===
          String(storeId)
      );


    if (!store) {
      return;
    }


    currentStore =
      store;


    sellerNameEl.textContent =
      titleCase(
        store.storeName ||
        "Local Store"
      );


    sellerAddrEl.textContent =
      cleanAddress(
        store
      );


    const whatsapp =
      String(
        store.whatsappNumber ||
        ""
      ).replace(
        /\D/g,
        ""
      );


    sellerContactEl.textContent =
      whatsapp
        ? `WhatsApp: +${whatsapp}`
        : "";


    sellerCardEl.classList.remove(
      "hidden"
    );


    viewStoreBtn.onclick =
      () => {

        window.location.href =
          `/store.html?storeId=${encodeURIComponent(
            store._id
          )}`;

      };


    directionsBtn.onclick =
      () => {

        openDirections(
          store
        );

      };


  } catch (err) {

    console.error(
      "Seller load error:",
      err
    );

  }
}


/* =========================================================
   DIRECTIONS
   ========================================================= */

function openDirections(
  store
) {

  const coords =
    store?.storeLocation
      ?.coordinates;


  if (
    Array.isArray(coords) &&
    coords.length === 2
  ) {

    const lon =
      Number(coords[0]);

    const lat =
      Number(coords[1]);


    if (
      Number.isFinite(lat) &&
      Number.isFinite(lon)
    ) {

      window.open(
        `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`,
        "_blank",
        "noopener"
      );

      return;
    }
  }


  const address =
    store?.addressText
      ?.fullAddress ||
    store?.addressText?.area ||
    store?.storeName ||
    "";


  if (address) {

    window.open(
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        address
      )}`,
      "_blank",
      "noopener"
    );

  }
}


/* =========================================================
   SIMILAR PRODUCTS
   ========================================================= */

async function loadSimilarProducts(
  product
) {

  if (
    !similarProductsEl ||
    !product
  ) {
    return;
  }


  similarProductsEl.innerHTML =
    '<div class="similar-empty">Loading recommendations…</div>';


  try {

    const [
      productsRes,
      storesRes
    ] = await Promise.all([

      fetch(
        "/api/products"
      ),

      fetch(
        "/api/stores"
      ),

    ]);


    if (
      !productsRes.ok ||
      !storesRes.ok
    ) {

      throw new Error(
        "Recommendation request failed."
      );

    }


    const productsData =
      await productsRes.json();


    const storesData =
      await storesRes.json();


    const allProducts =
      Array.isArray(
        productsData?.products
      )
        ? productsData.products
        : [];


    const storeMap =
      new Map(
        (
          storesData?.stores ||
          []
        ).map(
          (store) => [

            String(store._id),

            titleCase(
              store.storeName ||
              "Local Store"
            ),

          ]
        )
      );


    const ranked =
      rankSimilarProducts(
        product,
        allProducts
      );


    if (!ranked.length) {

      similarProductsEl.innerHTML =
        '<div class="similar-empty">No similar products available right now.</div>';

      return;
    }


    similarProductsEl.innerHTML =
      ranked
        .slice(0, 8)
        .map(
          ({
            product: item
          }) =>
            renderSimilarCard(
              item,

              storeMap.get(
                String(
                  item.storeId
                )
              ) ||
              "Local Store"
            )
        )
        .join("");


  } catch (err) {

    console.error(
      "Failed to load similar products:",
      err
    );


    similarProductsEl.innerHTML =
      '<div class="similar-empty">Could not load similar products.</div>';

  }
}


/* =========================================================
   SIMILAR PRODUCT RANKING
   ========================================================= */

function rankSimilarProducts(
  baseProduct,
  allProducts
) {

  const baseId =
    String(
      baseProduct._id ||
      ""
    );


  const baseTokens =
    new Set([
      ...tokenize(
        baseProduct.name
      ),

      ...tokenize(
        baseProduct.designName
      ),
    ]);


  const baseCategory =
    normalize(
      baseProduct.category
    );


  const baseFabric =
    normalize(
      baseProduct.fabric
    );


  const baseColor =
    normalize(
      baseProduct.color
    );


  const basePrice =
    toNumber(
      baseProduct.price
    );


  const baseSizes =
    new Set(
      (
        baseProduct.sizes ||
        []
      ).map(
        (size) =>
          normalize(size)
      )
    );


  const results = [];

  const seen =
    new Set();


  for (
    const product of allProducts
  ) {

    const id =
      String(
        product?._id ||
        ""
      );


    if (
      !id ||
      id === baseId ||
      seen.has(id)
    ) {
      continue;
    }


    let score = 0;


    const category =
      normalize(
        product.category
      );


    const fabric =
      normalize(
        product.fabric
      );


    const color =
      normalize(
        product.color
      );


    /* CATEGORY */

    if (
      baseCategory &&
      category &&
      baseCategory ===
        category
    ) {

      score += 42;

    }


    /* FABRIC */

    if (
      baseFabric &&
      fabric &&
      baseFabric ===
        fabric
    ) {

      score += 20;

    }


    /* COLOR */

    if (
      baseColor &&
      color &&
      baseColor ===
        color
    ) {

      score += 12;

    }


    /* SIZE */

    const sizes =
      new Set(
        (
          product.sizes ||
          []
        ).map(
          (size) =>
            normalize(size)
        )
      );


    const commonSizes =
      [
        ...sizes
      ].filter(
        (size) =>
          baseSizes.has(size)
      ).length;


    if (
      commonSizes > 0
    ) {

      score += Math.min(
        10,
        commonSizes * 4
      );

    }


    /* PRODUCT WORDS */

    const productTokens =
      new Set([

        ...tokenize(
          product.name
        ),

        ...tokenize(
          product.designName
        ),

      ]);


    let commonWords = 0;


    for (
      const token of baseTokens
    ) {

      if (
        productTokens.has(
          token
        )
      ) {

        commonWords += 1;

      }

    }


    score += Math.min(
      24,
      commonWords * 4
    );


    /*
       IMPORTANT:

       Store identity does NOT affect
       the recommendation score.

       This prevents the recommendation
       system from favouring a particular
       store simply because the current
       product came from that store.
    */


    /* PRICE */

    if (
      basePrice !== null
    ) {

      const productPrice =
        toNumber(
          product.price
        );


      if (
        productPrice !== null
      ) {

        const diffRatio =
          Math.abs(
            productPrice -
            basePrice
          ) /
          Math.max(
            basePrice,
            1
          );


        if (
          diffRatio <= 0.15
        ) {

          score += 8;

        } else if (
          diffRatio <= 0.30
        ) {

          score += 4;

        }

      }

    }


    if (
      score < 12
    ) {
      continue;
    }


    seen.add(id);


    results.push({
      product,
      score,
    });

  }


  results.sort(
    (a, b) => {

      if (
        b.score !==
        a.score
      ) {

        return (
          b.score -
          a.score
        );

      }


      const aPrice =
        toNumber(
          a.product.price
        ) ??
        Number.MAX_SAFE_INTEGER;


      const bPrice =
        toNumber(
          b.product.price
        ) ??
        Number.MAX_SAFE_INTEGER;


      return (
        aPrice -
        bPrice
      );

    }
  );


  return results;
}


/* =========================================================
   SIMILAR PRODUCT CARD
   ========================================================= */

function renderSimilarCard(
  product,
  storeName
) {

  const image =
    getPrimaryImage(
      product
    );


  const href =
    `/product.html?productId=${encodeURIComponent(
      product._id
    )}`;


  const rotation =
    getSimilarRotation(
      product
    );


  return `

    <a
      class="similar-card"
      href="${href}"
    >

      <div
        class="similar-image-wrap"
      >

        <img
          class="similar-image"
          src="${safeText(image)}"
          alt="${safeText(
            titleCase(
              product.name ||
              "Product"
            )
          )}"
          loading="lazy"
          decoding="async"
          style="--similar-image-rotation: ${rotation}deg;"
        />

      </div>


      <div class="similar-content">

        <h3 class="similar-name">
          ${safeText(
            titleCase(
              product.name ||
              "Product"
            )
          )}
        </h3>


        <p class="similar-meta">
          ${safeText(
            storeName
          )}
        </p>


        <p class="similar-price">
          ${formatPrice(
            product.price
          )}
        </p>

      </div>

    </a>

  `;
}


/* =========================================================
   CHECK AVAILABILITY
   ========================================================= */

checkAvailBtn?.addEventListener(
  "click",
  () => {

    if (
      !currentProduct ||
      !currentStore
    ) {

      alert(
        "Store information is still loading."
      );

      return;
    }


    const whatsapp =
      String(
        currentStore.whatsappNumber ||
        ""
      ).replace(
        /\D/g,
        ""
      );


    if (!whatsapp) {

      alert(
        "WhatsApp is not available for this store."
      );

      return;
    }


    const productLink =
      window.location.href;


    const sizeLine =
      selectedSize

        ? `Selected size: ${titleCase(
            selectedSize
          )}`

        : "Selected size: Not specified";


    const message =

`Hello ${
  currentStore.storeName ||
  "Store"
},

I would like to check availability for:

Product: ${
  titleCase(
    currentProduct.name ||
    "Product"
  )
}

Price: ${
  formatPrice(
    currentProduct.price
  )
}

Product ID: ${
  productId
}

${sizeLine}

Product Page:
${productLink}

Kindly confirm its availability. Thank you.`;


    const waLink =
      `https://wa.me/${whatsapp}?text=${encodeURIComponent(
        message
      )}`;


    window.open(
      waLink,
      "_blank",
      "noopener"
    );

  }
);


/* =========================================================
   WISHLIST
   ========================================================= */

addWishlistBtn?.addEventListener(
  "click",
  () => {

    const userId =
      localStorage.getItem(
        "userId"
      );


    if (!userId) {

      alert(
        "Please login first."
      );

      return;
    }


    if (!currentProduct) {

      alert(
        "Product is not loaded yet."
      );

      return;
    }


    let wishlist = [];


    try {

      wishlist =
        JSON.parse(
          localStorage.getItem(
            "ashvidha_wishlist"
          ) ||
          "[]"
        );

    } catch {

      wishlist = [];

    }


    const item = {

      productId:
        String(
          currentProduct._id
        ),

      storeId:
        String(
          currentProduct.storeId ||
          ""
        ),

      name:
        currentProduct.name,

      price:
        currentProduct.price,

      image:
        getPrimaryImage(
          currentProduct
        ),

    };


    const exists =
      wishlist.some(
        (saved) =>
          String(
            saved.productId
          ) ===
          item.productId
      );


    if (exists) {

      alert(
        "Already in Wishlist."
      );

      return;
    }


    wishlist.push(
      item
    );


    localStorage.setItem(
      "ashvidha_wishlist",

      JSON.stringify(
        wishlist
      )
    );


    alert(
      "Added to Wishlist."
    );

  }
);


/* =========================================================
   SEARCH
   ========================================================= */

function openSearch() {

  searchOverlay?.classList.remove(
    "hidden"
  );

  searchOverlay?.setAttribute(
    "aria-hidden",
    "false"
  );


  setTimeout(
    () =>
      searchInput?.focus(),
    40
  );
}


function closeSearch() {

  searchOverlay?.classList.add(
    "hidden"
  );

  searchOverlay?.setAttribute(
    "aria-hidden",
    "true"
  );
}


navSearchBtn?.addEventListener(
  "click",
  openSearch
);


closeSearchBtn?.addEventListener(
  "click",
  closeSearch
);


searchOverlay?.addEventListener(
  "click",
  (event) => {

    if (
      event.target ===
      searchOverlay
    ) {

      closeSearch();

    }

  }
);


document.addEventListener(
  "keydown",
  (event) => {

    if (
      event.key === "Escape"
    ) {

      closeSearch();

    }

  }
);


searchForm?.addEventListener(
  "submit",
  (event) => {

    event.preventDefault();


    const query =
      searchInput.value.trim();


    if (!query) {
      return;
    }


    window.location.href =
      `/?q=${encodeURIComponent(
        query
      )}`;

  }
);


/* =========================================================
   IMAGE ERROR
   ========================================================= */

imgEl?.addEventListener(
  "error",
  () => {

    if (
      imgEl.src !==
      FALLBACK_IMAGE
    ) {

      imgEl.src =
        FALLBACK_IMAGE;

      imgEl.style.setProperty(
        "--product-image-rotation",
        "0deg"
      );

    }

  }
);


/* =========================================================
   START
   ========================================================= */

loadProduct();