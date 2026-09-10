document.addEventListener("DOMContentLoaded", () => {

  const wishlistContainer = document.getElementById("wishlistItems");
  const countText = document.getElementById("wishlistCountText");
  const recentContainer = document.getElementById("recentContainer");

  const wishlist = JSON.parse(localStorage.getItem("locado_wishlist")) || [];
  const recent = JSON.parse(localStorage.getItem("locado_recently_viewed")) || [];

  // Wishlist Count
  countText.textContent = wishlist.length
    ? `${wishlist.length} item(s) saved`
    : "No saved items yet.";

  // Wishlist Rendering
  if (!wishlist.length) {
    wishlistContainer.innerHTML = `
      <div style="padding:40px;text-align:center;color:#777;">
        Your wishlist is waiting <br/>
        Start exploring nearby stores.
      </div>
    `;
  } else {
    wishlist.forEach(item => {

      const card = document.createElement("div");
      card.className = "wishlist-card";

      card.innerHTML = `
        <img src="${item.image}" />
        <div class="wishlist-info">
          <h3>${item.name}</h3>
          <div class="store-name">From Local Store</div>
          <div class="price">₹${item.price}</div>
          <div class="saved-date">Saved recently</div>
          <div class="card-buttons">
            <button class="view-btn">View Product</button>
            <button class="remove-btn">Remove</button>
          </div>
        </div>
      `;

      // View
      card.querySelector(".view-btn").addEventListener("click", () => {
        window.location.href = `/product.html?productId=${item.productId}`;
      });

      // Remove
      card.querySelector(".remove-btn").addEventListener("click", () => {
        const updated = wishlist.filter(p => p.productId !== item.productId);
        localStorage.setItem("locado_wishlist", JSON.stringify(updated));
        location.reload();
      });

      wishlistContainer.appendChild(card);
    });
  }

  // Recently Viewed Rendering
  if (recent.length) {
    recent.forEach(item => {
      const card = document.createElement("div");
      card.className = "recent-card";
      card.innerHTML = `
        <img src="${item.image}" />
        <p>${item.name}</p>
      `;

      card.addEventListener("click", () => {
        window.location.href = `/product.html?productId=${item.productId}`;
      });

      recentContainer.appendChild(card);
    });
  }

});
