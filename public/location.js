console.log("location.js loaded");

window.addEventListener("DOMContentLoaded", () => {
    detectUserLocation();
});

function detectUserLocation() {
    navigator.geolocation.getCurrentPosition(success, error, {
        enableHighAccuracy: true,
    });
}

function success(pos) {
    const lat = pos.coords.latitude;
    const lon = pos.coords.longitude;

    document.getElementById("locationNotice").innerText =
        "📍 Location detected. Loading nearby stores...";

    // Save customer location in backend
    saveCustomerLocation(lat, lon);

    // Load nearby stores
    loadStores();
}

function error() {
    document.getElementById("locationNotice").innerText =
        "⚠ Please allow location to view nearby stores.";
}

function saveCustomerLocation(lat, lon) {
    const userId = localStorage.getItem("userId");
    if (!userId) return;

    fetch("/api/save-location", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, lat, lon }),
    });
}

function loadStores() {
    fetch("/api/stores")
        .then(res => res.json())
        .then(data => {
            console.log("STORE DATA:", data);

            const stores = data.stores || [];
            const container = document.getElementById("storeContainer");
            container.innerHTML = "";

            if (!stores.length) {
                container.innerHTML = "<p>No stores found.</p>";
                return;
            }

            stores.forEach(store => {
                const card = document.createElement("a");
                card.className = "store-card";
                card.href = `/store.html?storeId=${store._id}`;
                card.style.textDecoration = "none";
                card.style.color = "inherit";

                card.innerHTML = `
                    <h3>${store.storeName || store.name || "Store"}</h3>
                    <p>${store.address || "Location not added"}</p>
                `;

                card.addEventListener("click", () => {
                    localStorage.setItem("storeId", store._id);
                });

                container.appendChild(card);
            });
        })
        .catch(err => {
            console.error("Error loading stores:", err);
        });
}

