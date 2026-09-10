async function registerPush(userId = null, storeId = null) {
  if (!("serviceWorker" in navigator)) {
    console.log("Service Worker not supported");
    return;
  }

  const reg = await navigator.serviceWorker.register("/sw.js");
  console.log("SW registered", reg);

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    alert("Please allow notifications to get updates.");
    return;
  }

  const vapidPublicKey = "BD1vq8D4crdzOe7IZkZi2T8uQKgXElT_FqU6Df6gAV3Ck-t6ZPKYAdn5aF5ZaW2vyqQHPii_GnRJHNVNIdPOBow";

  const sub = await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
  });

  await fetch("/api/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, storeId, subscription: sub }),
  });

  console.log("Push subscription saved");
}

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i);
  return outputArray;
}
