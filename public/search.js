/* =========================================================
   ASHVIDHA SEARCH
   ========================================================= */


/* =========================================================
   LOCATION
   ========================================================= */

function getLatLonFromLocalStorage() {

  const userId = localStorage.getItem("userId");

  const perUserLat = userId
    ? localStorage.getItem(`userLat_${userId}`)
    : null;

  const perUserLon = userId
    ? localStorage.getItem(`userLon_${userId}`)
    : null;

  const lat =
    perUserLat ||
    localStorage.getItem("userLat");

  const lon =
    perUserLon ||
    localStorage.getItem("userLon");

  const nLat = Number(lat);
  const nLon = Number(lon);

  if (
    !Number.isFinite(nLat) ||
    !Number.isFinite(nLon)
  ) {
    return null;
  }

  return {
    lat: nLat,
    lon: nLon
  };
}



/* =========================================================
   HTML SAFETY
   ========================================================= */

function escapeHtml(text) {

  return String(text ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}



/* =========================================================
   PRODUCT IMAGE
   ========================================================= */

function productImage(product) {

  if (
    product &&
    product.imageUrl
  ) {
    return product.imageUrl;
  }

  if (
    product &&
    product.image
  ) {
    return product.image;
  }

  if (
    product &&
    Array.isArray(product.images) &&
    product.images.length
  ) {
    return product.images[0];
  }

  return "";
}



/* =========================================================
   WISHLIST
   ========================================================= */

function addToWishlist(product) {

  const list = JSON.parse(
    localStorage.getItem("locado_wishlist") || "[]"
  );

  const productId =
    String(product?._id || "");

  if (!productId) {
    return false;
  }

  const alreadyExists = list.some(
    item =>
      String(item.productId) === productId
  );

  if (alreadyExists) {
    return true;
  }

  list.push({
    productId,

    storeId:
      String(product.storeId || ""),

    name:
      product.name || "Product",

    price:
      product.price ?? null,

    image:
      productImage(product)
  });

  localStorage.setItem(
    "locado_wishlist",
    JSON.stringify(list)
  );

  return true;
}



/* =========================================================
   PRICE RANGE
   ========================================================= */

function parsePriceRange(value) {

  if (value === "0-500") {

    return {
      minPrice: 0,
      maxPrice: 500
    };

  }

  if (value === "500-1000") {

    return {
      minPrice: 500,
      maxPrice: 1000
    };

  }

  if (value === "1000+") {

    return {
      minPrice: 1000
    };

  }

  return {};
}



/* =========================================================
   FILTERS
   ========================================================= */

function getSelectedFilters() {

  const priceFilter =
    document.getElementById("priceFilter");

  const categoryFilter =
    document.getElementById("categoryFilter");

  return {

    priceRange:
      priceFilter?.value || "",

    category:
      (categoryFilter?.value || "").trim()

  };
}



/* =========================================================
   API URL
   ========================================================= */

function buildSearchUrl(
  query,
  coords,
  filters
) {

  const params =
    new URLSearchParams();

  params.set(
    "q",
    query
  );

  params.set(
    "lat",
    String(coords.lat)
  );

  params.set(
    "lon",
    String(coords.lon)
  );


  const priceQuery =
    parsePriceRange(
      filters.priceRange
    );


  if (
    Number.isFinite(
      priceQuery.minPrice
    )
  ) {

    params.set(
      "minPrice",
      String(priceQuery.minPrice)
    );

  }


  if (
    Number.isFinite(
      priceQuery.maxPrice
    )
  ) {

    params.set(
      "maxPrice",
      String(priceQuery.maxPrice)
    );

  }


  if (filters.category) {

    params.set(
      "category",
      filters.category
    );

  }


  return `/api/search?${params.toString()}`;
}



/* =========================================================
   PAGE URL
   ========================================================= */

function syncPageUrl(
  query,
  filters
) {

  const params =
    new URLSearchParams();

  if (query) {

    params.set(
      "q",
      query
    );

  }

  if (filters.priceRange) {

    params.set(
      "priceRange",
      filters.priceRange
    );

  }

  if (filters.category) {

    params.set(
      "category",
      filters.category
    );

  }


  const nextUrl =
    params.toString()
      ? `/search.html?${params.toString()}`
      : "/search.html";


  window.history.replaceState(
    {},
    "",
    nextUrl
  );
}



/* =========================================================
   PRODUCT CARD
   ========================================================= */

function renderProductCard(
  result
) {

  const product =
    result.product || result;

  const storeName =
    result.storeName ||
    product.storeName ||
    "Local Store";

  const distance =
    Number.isFinite(
      Number(result.distance)
    )
      ? Number(result.distance)
      : null;


  const card =
    document.createElement("article");

  card.className =
    "product-card";


  const image =
    productImage(product);


  const imageHtml = image

    ? `
      <img
        class="product-image"
        src="${escapeHtml(image)}"
        alt="${escapeHtml(
          product.name || "Product"
        )}"
        loading="lazy"
        decoding="async"
      >
    `

    : `
      <div class="product-image-placeholder">
        Image unavailable
      </div>
    `;


  const price =
    Number.isFinite(
      Number(product.price)
    )
      ? `₹${Number(product.price).toLocaleString("en-IN")}`
      : "Price unavailable";


  const distanceText =
    distance !== null
      ? `${distance.toFixed(1)} km away`
      : "Nearby";


  card.innerHTML = `

    <div class="product-image-wrap">

      <a
        href="/product.html?productId=${encodeURIComponent(
          product._id || ""
        )}"
        aria-label="View ${escapeHtml(
          product.name || "product"
        )}"
      >

        ${imageHtml}

      </a>


      <button
        type="button"
        class="wishlist-btn"
        aria-label="Add to wishlist"
        title="Add to wishlist"
      ></button>

    </div>


    <div class="product-info">

      <h2 class="product-name">
        ${escapeHtml(
          product.name || "Product"
        )}
      </h2>


      <div class="product-price-row">

        <p class="product-price">
          ${price}
        </p>

      </div>


      <div class="product-meta">

        <span class="product-store">
          ${escapeHtml(storeName)}
        </span>

        <span class="product-distance">
          · ${escapeHtml(distanceText)}
        </span>

      </div>


      <div class="product-actions">

        <button
          type="button"
          class="visit-btn"
        >
          Visit Store
        </button>

      </div>

    </div>

  `;


  /* -------------------------------------------------------
     Wishlist
     ------------------------------------------------------- */

  const wishBtn =
    card.querySelector(
      ".wishlist-btn"
    );


  const existingWishlist =
    JSON.parse(
      localStorage.getItem(
        "locado_wishlist"
      ) || "[]"
    );


  const alreadySaved =
    existingWishlist.some(
      item =>
        String(item.productId) ===
        String(product._id)
    );


  if (alreadySaved) {

    wishBtn?.classList.add(
      "saved"
    );

  }


  wishBtn?.addEventListener(
    "click",
    event => {

      event.preventDefault();
      event.stopPropagation();


      const saved =
        addToWishlist(product);


      if (saved) {

        wishBtn.classList.add(
          "saved"
        );

      }

    }
  );


  /* -------------------------------------------------------
     Visit Store
     ------------------------------------------------------- */

  const visitBtn =
    card.querySelector(
      ".visit-btn"
    );


  visitBtn?.addEventListener(
    "click",
    () => {

      const storeId =
        result.storeId ||
        product.storeId;


      if (!storeId) {
        return;
      }


      window.location.href =
        `/store.html?storeId=${encodeURIComponent(
          storeId
        )}`;

    }
  );


  return card;
}



/* =========================================================
   LOAD RESULTS
   ========================================================= */

async function loadSearchResults(
  query,
  filters
) {

  const summary =
    document.getElementById(
      "searchSummary"
    );

  const resultsRoot =
    document.getElementById(
      "productResults"
    );

  const heading =
    document.getElementById(
      "searchHeading"
    );


  if (
    !summary ||
    !resultsRoot
  ) {
    return;
  }


  if (!query) {

    if (heading) {

      heading.textContent =
        "Find what you need nearby.";

    }

    summary.textContent =
      "Search for products available at local stores near you.";

    resultsRoot.innerHTML = `
      <div class="empty-state">
        Search for something to get started.
      </div>
    `;

    return;
  }


  if (heading) {

    heading.textContent =
      `Results for "${query}"`;

  }


  const coords =
    getLatLonFromLocalStorage();


  if (!coords) {

    summary.textContent =
      "Location is required for nearby search.";

    resultsRoot.innerHTML = `
      <div class="empty-state">
        Please enable your location from the home page
        before searching for nearby products.
      </div>
    `;

    return;
  }


  summary.textContent =
    "Finding matching products nearby...";


  resultsRoot.innerHTML = `
    <div class="empty-state">
      Finding products near you...
    </div>
  `;


  try {

    const url =
      buildSearchUrl(
        query,
        coords,
        filters
      );


    const response =
      await fetch(url);


    if (!response.ok) {

      throw new Error(
        `Search request failed: ${response.status}`
      );

    }


    const data =
      await response.json();


    /*
      New API response:
      {
        products: [...]
      }

      Each product contains:
      storeName
      storeId
      distance
    */

    const results =
      Array.isArray(data)
        ? data
        : Array.isArray(data.products)
          ? data.products
          : [];


    if (!results.length) {

      summary.textContent =
        `No matches found for "${query}".`;

      resultsRoot.innerHTML = `
        <div class="empty-state">
          No matching products were found
          at nearby stores.
        </div>
      `;

      return;
    }


    summary.textContent =
      `${results.length} ${
        results.length === 1
          ? "product"
          : "products"
      } found nearby`;


    const grid =
      document.createElement(
        "div"
      );

    grid.className =
      "products-grid";


    results.forEach(
      result => {

        grid.appendChild(
          renderProductCard(
            result
          )
        );

      }
    );


    resultsRoot.innerHTML = "";

    resultsRoot.appendChild(
      grid
    );

  } catch (error) {

    console.error(
      "Search error:",
      error
    );


    summary.textContent =
      "Search could not be completed.";


    resultsRoot.innerHTML = `
      <div class="empty-state">
        Something went wrong while searching.
        Please try again.
      </div>
    `;

  }

}



/* =========================================================
   PAGE START
   ========================================================= */

document.addEventListener(
  "DOMContentLoaded",
  () => {

    const params =
      new URLSearchParams(
        window.location.search
      );


    let currentQuery =
      (params.get("q") || "").trim();


    const searchInput =
      document.getElementById(
        "searchInput"
      );

    const searchBtn =
      document.getElementById(
        "searchBtn"
      );

    const searchForm =
      document.getElementById(
        "searchForm"
      );


    const priceFilter =
      document.getElementById(
        "priceFilter"
      );


    const categoryFilter =
      document.getElementById(
        "categoryFilter"
      );


    const clearFiltersBtn =
      document.getElementById(
        "clearFiltersBtn"
      );


    /* -------------------------------------------------------
       Restore URL state
       ------------------------------------------------------- */

    const initialPriceRange =
      params.get(
        "priceRange"
      ) || "";


    const initialCategory =
      params.get(
        "category"
      ) || "";


    if (searchInput) {

      searchInput.value =
        currentQuery;

    }


    if (priceFilter) {

      priceFilter.value =
        initialPriceRange;

    }


    if (categoryFilter) {

      categoryFilter.value =
        initialCategory;

    }


    /* -------------------------------------------------------
       Search
       ------------------------------------------------------- */

    const go = () => {

      const nextQuery =
        (
          searchInput?.value ||
          ""
        ).trim();


      if (!nextQuery) {

        searchInput?.focus();

        return;

      }


      currentQuery =
        nextQuery;


      const filters =
        getSelectedFilters();


      syncPageUrl(
        currentQuery,
        filters
      );


      loadSearchResults(
        currentQuery,
        filters
      );

    };


    /* -------------------------------------------------------
       Filters
       ------------------------------------------------------- */

    const applyFilters = () => {

      const activeQuery =
        (
          searchInput?.value ||
          currentQuery ||
          ""
        ).trim();


      currentQuery =
        activeQuery;


      const filters =
        getSelectedFilters();


      syncPageUrl(
        activeQuery,
        filters
      );


      loadSearchResults(
        activeQuery,
        filters
      );

    };


    /* -------------------------------------------------------
       Clear
       ------------------------------------------------------- */

    const clearFilters = () => {

      if (priceFilter) {

        priceFilter.value = "";

      }


      if (categoryFilter) {

        categoryFilter.value = "";

      }


      applyFilters();

    };


    /* -------------------------------------------------------
       Events
       ------------------------------------------------------- */

    searchBtn?.addEventListener(
      "click",
      event => {

        event.preventDefault();

        go();

      }
    );


    searchForm?.addEventListener(
      "submit",
      event => {

        event.preventDefault();

        go();

      }
    );


    searchInput?.addEventListener(
      "keydown",
      event => {

        if (
          event.key === "Enter"
        ) {

          event.preventDefault();

          go();

        }

      }
    );


    priceFilter?.addEventListener(
      "change",
      applyFilters
    );


    categoryFilter?.addEventListener(
      "change",
      applyFilters
    );


    clearFiltersBtn?.addEventListener(
      "click",
      clearFilters
    );


    /* -------------------------------------------------------
       Initial search
       ------------------------------------------------------- */

    loadSearchResults(
      currentQuery,
      getSelectedFilters()
    );

  }
);