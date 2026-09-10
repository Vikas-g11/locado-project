// ============================
// NOTIFICATION MODAL LOGIC
// ============================

window.showNotificationPopupAfterLocation = function () {
  const userId = localStorage.getItem("userId");
  if (!userId) return;

  const decisionKey = `notiDecision_${userId}`;

  // Already decided → don't show again
  if (localStorage.getItem(decisionKey)) return;

  // Browser doesn't support notifications
  if (!("Notification" in window)) return;

  const modal = document.getElementById("notiModal");
  if (!modal) return;

  modal.classList.remove("hidden");

  const closeModal = () => {
    modal.classList.add("hidden");
  };

  // ENABLE notifications
  document.getElementById("notiAllowBtn").onclick = async () => {
    const permission = await Notification.requestPermission();

    if (permission === "granted") {
      localStorage.setItem(decisionKey, "granted");
    } else {
      localStorage.setItem(decisionKey, "denied");
    }

    closeModal();
  };

  // NOT NOW
  document.getElementById("notiLaterBtn").onclick = () => {
    localStorage.setItem(decisionKey, "skipped");
    closeModal();
  };

  // CLOSE (X)
  document.getElementById("notiCloseBtn").onclick = () => {
    localStorage.setItem(decisionKey, "skipped");
    closeModal();
  };
};
