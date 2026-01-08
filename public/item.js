// When store page loads, notify server to increment view count
(function incrementStoreView() {
  const params = new URLSearchParams(location.search);
  const storeId = params.get("id") || localStorage.getItem("storeId");
  if (!storeId) return;
  fetch(`/api/store/${storeId}/view`, { method: "POST" }).catch(err => console.warn("view increment failed", err));
})();
