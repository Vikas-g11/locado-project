console.log("search.js loaded");

function getQuery() {
  const params = new URLSearchParams(window.location.search);
  return params.get("q");
}

const q = getQuery();
document.getElementById("searchTitle").textContent = `Search results for "${q}"`;

const grid = document.getElementById("resultsGrid");
const empty = document.getElementById("noResults");

async function loadResults() {
  const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
  const data = await res.json();
  const products = data.products || [];

  if (products.length === 0) {
    empty.style.display = "block";
    return;
  }

  products.forEach(prod => {
    const card = document.createElement("div");
    card.className = "result-card";

    card.innerHTML = `
      <img src="${prod.images?.[0] || prod.imageUrl || "/placeholder.png"}" class="result-img">
      <h3>${prod.name}</h3>
      <p class="result-price">₹ ${prod.price}</p>
    `;

    card.addEventListener("click", () => {
      window.location.href = `/product.html?productId=${prod._id}`;
    });

    grid.appendChild(card);
  });
}

loadResults();
