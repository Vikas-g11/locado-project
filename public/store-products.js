/* =========================================================
   LOCADO STORE PAGE
   Product loading + filters + sorting
   ========================================================= */

(async function () {

  "use strict";


  /* =======================================================
     GET STORE ID
     ======================================================= */

  const queryParams =
    new URLSearchParams(
      window.location.search
    );

  const storeId =
    queryParams.get("storeId") ||
    localStorage.getItem("storeId");


  if (!storeId) {

    alert(
      "No store selected. Redirecting to home."
    );

    window.location.href = "/";

    return;
  }


  /* =======================================================
     DOM ELEMENTS
     ======================================================= */

  const storeNameEl =
    document.getElementById(
      "storeName"
    );

  const breadcrumbStoreNameEl =
    document.getElementById(
      "breadcrumbStoreName"
    );

  const storeAddressEl =
    document.getElementById(
      "storeAddress"
    );

  const storeContactEl =
    document.getElementById(
      "storeContact"
    );

  const directionsBtn =
    document.getElementById(
      "directionsBtn"
    );

  const callBtn =
    document.getElementById(
      "callBtn"
    );

  const productsGrid =
    document.getElementById(
      "productsGrid"
    );

  const productCountEl =
    document.getElementById(
      "productCount"
    );

  const emptyMsg =
    document.getElementById(
      "emptyMsg"
    );

  const filterToggle =
    document.getElementById(
      "filterToggle"
    );

  const filterPanel =
    document.getElementById(
      "filterPanel"
    );

  const sortToggle =
    document.getElementById(
      "sortToggle"
    );

  const sortPanel =
    document.getElementById(
      "sortPanel"
    );

  const currentSortEl =
    document.getElementById(
      "currentSort"
    );


  /* =======================================================
     STATE
     ======================================================= */

  let allProducts = [];

  let currentFilter = "all";

  let currentSort = "newest";


  /* =======================================================
     TEXT HELPERS
     ======================================================= */

  function escapeHtml(value) {

    return String(value ?? "")
      .replace(
        /[&<>"']/g,
        function (character) {

          const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
          };

          return entities[character];
        }
      );
  }


  /*
   * Converts:
   *
   * "shree stores"
   *       ↓
   * "Shree Stores"
   *
   * "cotton t shirt"
   *       ↓
   * "Cotton T Shirt"
   */

  function titleCase(value) {

    return String(value ?? "")
      .trim()
      .toLowerCase()
      .replace(
        /\b\w/g,
        function (character) {
          return character.toUpperCase();
        }
      );
  }


  /* =======================================================
     PRODUCT IMAGE
     ======================================================= */

  function getProductImage(product) {

    return (
      product?.images?.[0] ||
      product?.imageUrl ||
      product?.image ||
      ""
    );
  }


  /* =======================================================
     IMAGE ROTATION
     ======================================================= */

  function getImageRotation(product) {

    /*
     * First preference:
     *
     * imageRotation from database.
     *
     * Example:
     *
     * imageRotation: 90
     */

    const databaseRotation =
      Number(
        product?.imageRotation ??
        product?.rotation
      );


    const validRotations = [
      -180,
      -90,
      0,
      90,
      180
    ];


    if (
      Number.isFinite(
        databaseRotation
      ) &&
      validRotations.includes(
        databaseRotation
      )
    ) {

      return databaseRotation;
    }


    /*
     * TEMPORARY DEMO FIX
     *
     * Your current T-Shirt demo image
     * is uploaded sideways.
     *
     * We correct only that product.
     *
     * Once imageRotation is stored in
     * the database, this fallback will
     * no longer be needed.
     */

    const productName =
      String(
        product?.name || ""
      )
        .trim()
        .toLowerCase();


    if (
      productName === "t shirt" ||
      productName === "t-shirt" ||
      productName === "tshirt"
    ) {

      return 90;
    }


    return 0;
  }


  /* =======================================================
     IMAGE SCALE
     ======================================================= */

  function getImageScale(product) {

    const scale =
      Number(
        product?.imageScale
      );


    if (
      Number.isFinite(scale) &&
      scale >= 0.65 &&
      scale <= 1.15
    ) {

      return scale;
    }


    return 0.90;
  }


  /* =======================================================
     PRODUCT CATEGORY / MATERIAL
     ======================================================= */

  function getProductCategory(product) {

    const possibleValues = [

      product?.category,

      product?.material,

      product?.fabric,

      product?.type,

      product?.occasion

    ];


    return possibleValues
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
  }


  /* =======================================================
     FILTER MATCH
     ======================================================= */

  function matchesFilter(product) {

    if (
      currentFilter === "all"
    ) {

      return true;
    }


    const category =
      getProductCategory(
        product
      );


    return category.includes(
      currentFilter
    );
  }


  /* =======================================================
     SORT PRODUCTS
     ======================================================= */

  function sortProducts(products) {

    const sorted =
      [...products];


    if (
      currentSort === "low"
    ) {

      sorted.sort(
        function (a, b) {

          return (
            Number(a.price || 0) -
            Number(b.price || 0)
          );
        }
      );

      return sorted;
    }


    if (
      currentSort === "high"
    ) {

      sorted.sort(
        function (a, b) {

          return (
            Number(b.price || 0) -
            Number(a.price || 0)
          );
        }
      );

      return sorted;
    }


    /*
     * Newest
     */

    sorted.sort(
      function (a, b) {

        const dateA =
          new Date(
            a.createdAt || 0
          ).getTime();

        const dateB =
          new Date(
            b.createdAt || 0
          ).getTime();

        return dateB - dateA;
      }
    );


    return sorted;
  }


  /* =======================================================
     UPDATE PRODUCT COUNT
     ======================================================= */

  function updateProductCount(
    count
  ) {

    if (!productCountEl) {
      return;
    }


    productCountEl.textContent =
      `${count} ${
        count === 1
          ? "product"
          : "products"
      }`;
  }


  /* =======================================================
     CREATE PRODUCT CARD
     ======================================================= */

  function createProductCard(
    product
  ) {

    const card =
      document.createElement(
        "article"
      );


    card.className =
      "product-card";


    const productName =
      titleCase(
        product?.name ||
        "Product"
      );


    const image =
      getProductImage(
        product
      );


    const price =
      Number(
        product?.price
      );


    const hasPrice =
      Number.isFinite(price) &&
      price > 0;


    const rotation =
      getImageRotation(
        product
      );


    const scale =
      getImageScale(
        product
      );


    card.style.setProperty(
      "--product-rotation",
      `${rotation}deg`
    );


    card.style.setProperty(
      "--product-scale",
      scale
    );


    card.innerHTML = `

      <div class="product-image-box">

        ${
          image
            ? `
              <img
                src="${escapeHtml(image)}"
                alt="${escapeHtml(productName)}"
                loading="lazy"
              >
            `
            : `
              <div
                style="
                  color:#8a919b;
                  font-size:13px;
                "
              >
                Image unavailable
              </div>
            `
        }

      </div>


      <div class="product-info">

        <h3 class="product-title">
          ${escapeHtml(productName)}
        </h3>


        ${
          hasPrice
            ? `
              <p class="product-price">
                Rs ${escapeHtml(
                  Math.round(price)
                )}
              </p>
            `
            : ""
        }


        <p class="product-details">
          View product details
        </p>


        <a
          class="product-link"
          href="/product.html?productId=${encodeURIComponent(
            product?._id || ""
          )}"
        >
          View details →
        </a>

      </div>
    `;


    /*
     * Clicking the card opens
     * the individual product page.
     */

    card.addEventListener(
      "click",
      function (event) {

        /*
         * If the user clicked the
         * actual link, let the link
         * handle navigation.
         */

        if (
          event.target.closest(
            ".product-link"
          )
        ) {

          return;
        }


        const productId =
          product?._id;


        if (!productId) {
          return;
        }


        window.location.href =
          `/product.html?productId=${encodeURIComponent(
            productId
          )}`;
      }
    );


    return card;
  }


  /* =======================================================
     RENDER PRODUCTS
     ======================================================= */

  function renderProducts() {

    if (!productsGrid) {
      return;
    }


    const filtered =
      allProducts.filter(
        matchesFilter
      );


    const sorted =
      sortProducts(
        filtered
      );


    productsGrid.innerHTML = "";


    updateProductCount(
      sorted.length
    );


    if (!sorted.length) {

      if (emptyMsg) {

        emptyMsg.hidden = false;

        emptyMsg.textContent =
          currentFilter === "all"
            ? "No products have been added to this store yet."
            : "No products match this filter.";
      }

      return;
    }


    if (emptyMsg) {
      emptyMsg.hidden = true;
    }


    sorted.forEach(
      function (product) {

        productsGrid.appendChild(
          createProductCard(
            product
          )
        );
      }
    );
  }


  /* =======================================================
     DROPDOWN HELPERS
     ======================================================= */

  function closeFilter() {

    if (!filterPanel) {
      return;
    }


    filterPanel.hidden = true;


    if (filterToggle) {

      filterToggle.setAttribute(
        "aria-expanded",
        "false"
      );
    }
  }


  function closeSort() {

    if (!sortPanel) {
      return;
    }


    sortPanel.hidden = true;


    if (sortToggle) {

      sortToggle.setAttribute(
        "aria-expanded",
        "false"
      );
    }
  }


  function toggleFilter() {

    if (!filterPanel) {
      return;
    }


    const willOpen =
      filterPanel.hidden;


    closeSort();


    filterPanel.hidden =
      !willOpen;


    filterToggle.setAttribute(
      "aria-expanded",
      String(willOpen)
    );
  }


  function toggleSort() {

    if (!sortPanel) {
      return;
    }


    const willOpen =
      sortPanel.hidden;


    closeFilter();


    sortPanel.hidden =
      !willOpen;


    sortToggle.setAttribute(
      "aria-expanded",
      String(willOpen)
    );
  }


  /* =======================================================
     FILTER EVENTS
     ======================================================= */

  if (filterToggle) {

    filterToggle.addEventListener(
      "click",
      function (event) {

        event.stopPropagation();

        toggleFilter();
      }
    );
  }


  document
    .querySelectorAll(
      ".filter-option"
    )
    .forEach(
      function (button) {

        button.addEventListener(
          "click",
          function () {

            currentFilter =
              button.dataset.filter ||
              "all";


            document
              .querySelectorAll(
                ".filter-option"
              )
              .forEach(
                function (item) {

                  item.classList.remove(
                    "active"
                  );
                }
              );


            button.classList.add(
              "active"
            );


            closeFilter();

            renderProducts();
          }
        );
      }
    );


  /* =======================================================
     SORT EVENTS
     ======================================================= */

  if (sortToggle) {

    sortToggle.addEventListener(
      "click",
      function (event) {

        event.stopPropagation();

        toggleSort();
      }
    );
  }


  document
    .querySelectorAll(
      ".sort-option"
    )
    .forEach(
      function (button) {

        button.addEventListener(
          "click",
          function () {

            currentSort =
              button.dataset.sort ||
              "newest";


            document
              .querySelectorAll(
                ".sort-option"
              )
              .forEach(
                function (item) {

                  item.classList.remove(
                    "active"
                  );
                }
              );


            button.classList.add(
              "active"
            );


            if (currentSortEl) {

              currentSortEl.textContent =
                button.textContent.trim();
            }


            closeSort();

            renderProducts();
          }
        );
      }
    );


  /* =======================================================
     CLOSE DROPDOWNS WHEN CLICKING OUTSIDE
     ======================================================= */

  document.addEventListener(
    "click",
    function (event) {

      if (
        !event.target.closest(
          ".browse-control"
        )
      ) {

        closeFilter();

        closeSort();
      }
    }
  );


  /* =======================================================
     LOAD STORE
     ======================================================= */

  async function loadStore() {

    const response =
      await fetch(
        "/api/stores"
      );


    if (!response.ok) {

      throw new Error(
        "Could not load stores."
      );
    }


    const data =
      await response.json();


    const stores =
      data.stores || [];


    return stores.find(
      function (store) {

        return String(
          store._id ||
          store.id
        ) === String(
          storeId
        );
      }
    );
  }


  /* =======================================================
     LOAD PRODUCTS
     ======================================================= */

  async function loadProducts() {

    const response =
      await fetch(
        `/api/products?storeId=${encodeURIComponent(
          storeId
        )}`
      );


    if (!response.ok) {

      throw new Error(
        "Could not load products."
      );
    }


    const data =
      await response.json();


    return data.products || [];
  }


  /* =======================================================
     DISPLAY STORE
     ======================================================= */

  function displayStore(
    store
  ) {

    if (!store) {
      return;
    }


    const storeName =
      titleCase(
        store.storeName ||
        "Store"
      );


    const address =
      store.addressText?.fullAddress ||
      store.addressText?.area ||
      store.address ||
      "Location not added";


    const phone =
      store.contact ||
      "";


    if (storeNameEl) {

      storeNameEl.textContent =
        storeName;
    }


    if (breadcrumbStoreNameEl) {

      breadcrumbStoreNameEl.textContent =
        storeName;
    }


    if (storeAddressEl) {

      storeAddressEl.textContent =
        address;
    }


    if (storeContactEl) {

      storeContactEl.textContent =
        phone
          ? `Phone: ${phone}`
          : "";
    }


    /* ---------------------------------------------
       Directions
       --------------------------------------------- */

    if (directionsBtn) {

      if (
        address &&
        address !==
          "Location not added"
      ) {

        directionsBtn.href =
          `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
            address
          )}`;

        directionsBtn.classList.remove(
          "disabled"
        );

      } else {

        directionsBtn.href =
          "#";

        directionsBtn.classList.add(
          "disabled"
        );
      }
    }


    /* ---------------------------------------------
       Call
       --------------------------------------------- */

    if (callBtn) {

      if (phone) {

        callBtn.href =
          `tel:${phone}`;

        callBtn.classList.remove(
          "disabled"
        );

      } else {

        callBtn.href =
          "#";

        callBtn.classList.add(
          "disabled"
        );
      }
    }
  }


  /* =======================================================
     MAIN
     ======================================================= */

  try {

    const store =
      await loadStore();


    displayStore(
      store
    );


    allProducts =
      await loadProducts();


    renderProducts();


  } catch (error) {

    console.error(
      "Store page error:",
      error
    );


    if (emptyMsg) {

      emptyMsg.hidden = false;

      emptyMsg.textContent =
        "Could not load this store right now. Please try again.";
    }
  }

})();