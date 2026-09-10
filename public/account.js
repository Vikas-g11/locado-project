// =========================================================
// LOCADO / ASHVIDHA - ACCOUNT PAGE
// =========================================================

document.addEventListener("DOMContentLoaded", () => {

  // =======================================================
  // USER SESSION
  // =======================================================

  const userId = localStorage.getItem("userId");

  if (!userId) {
    window.location.href = "/login.html";
    return;
  }


  // =======================================================
  // ELEMENTS
  // =======================================================

  const nameEl =
    document.getElementById("nameText");

  const emailEl =
    document.getElementById("emailText");

  const avatarEl =
    document.getElementById("avatarImg");

  const wlCount =
    document.getElementById("wlCount");

  const pwdForm =
    document.getElementById("pwdForm");

  const currPwd =
    document.getElementById("currPwd");

  const newPwd =
    document.getElementById("newPwd");

  const confirmPwd =
    document.getElementById("confirmPwd");

  const passwordMessage =
    document.getElementById("passwordMessage");

  const updatePasswordBtn =
    document.getElementById("updatePasswordBtn");


  // =======================================================
  // AVATAR
  // =======================================================

  function generateAvatar(name) {

    if (!avatarEl) return;

    const letter =
      (name || "U")
        .trim()
        .charAt(0)
        .toUpperCase() || "U";


    const colors = [
      "#ED6B38",
      "#4F46E5",
      "#16A34A",
      "#DC2626",
      "#9333EA",
      "#0EA5E9"
    ];


    const color =
      colors[
        letter.charCodeAt(0) % colors.length
      ];


    avatarEl.style.display = "grid";
    avatarEl.style.placeItems = "center";
    avatarEl.style.background = color;
    avatarEl.style.color = "#ffffff";
    avatarEl.style.fontSize = "20px";
    avatarEl.style.fontWeight = "700";


    avatarEl.textContent = letter;
  }



  // =======================================================
  // LOAD USER DETAILS
  // =======================================================

  async function loadUser() {

    try {

      const response =
        await fetch(`/api/user/${userId}`);


      if (!response.ok) {
        throw new Error(
          `User request failed: ${response.status}`
        );
      }


      const data =
        await response.json();


      if (!data || !data.ok || !data.user) {

        console.warn(
          "User data not available:",
          data
        );

        return;
      }


      const user =
        data.user;


      // -------------------------------
      // NAME
      // -------------------------------

      if (nameEl) {

        nameEl.textContent =
          user.name || "Your name";
      }


      // -------------------------------
      // EMAIL
      // -------------------------------

      if (emailEl) {

        emailEl.textContent =
          user.email || "";
      }


      // -------------------------------
      // AVATAR
      // -------------------------------

      if (
        user.avatar &&
        avatarEl
      ) {

        // Only use an actual image
        // if the backend provides one.

        avatarEl.style.backgroundImage =
          `url("${user.avatar}")`;

        avatarEl.style.backgroundSize =
          "cover";

        avatarEl.style.backgroundPosition =
          "center";

        avatarEl.textContent = "";

      } else {

        generateAvatar(user.name);
      }

    } catch (error) {

      console.error(
        "User load error:",
        error
      );

      if (nameEl) {
        nameEl.textContent =
          "Unable to load account";
      }

    }

  }


  // =======================================================
  // WISHLIST COUNT
  // =======================================================

  function updateWishlistCount() {

    if (!wlCount) return;


    try {

      const wishlist =
        JSON.parse(
          localStorage.getItem(
            "locado_wishlist"
          )
        ) || [];


      wlCount.textContent =
        wishlist.length;

    } catch (error) {

      console.warn(
        "Wishlist read error:",
        error
      );

      wlCount.textContent = "0";
    }

  }



  // =======================================================
  // PASSWORD MESSAGE
  // =======================================================

  function showPasswordMessage(
    message,
    type = "normal"
  ) {

    if (!passwordMessage) return;


    passwordMessage.textContent =
      message;


    if (type === "success") {

      passwordMessage.style.color =
        "#15803d";

    } else if (type === "error") {

      passwordMessage.style.color =
        "#dc2626";

    } else {

      passwordMessage.style.color =
        "#64748b";
    }

  }



  // =======================================================
  // PASSWORD CHANGE
  // =======================================================

  pwdForm?.addEventListener(
    "submit",
    async (event) => {

      event.preventDefault();


      const currentPassword =
        currPwd?.value.trim() || "";

      const newPassword =
        newPwd?.value.trim() || "";

      const confirmPassword =
        confirmPwd?.value.trim() || "";


      // -------------------------------
      // VALIDATION
      // -------------------------------

      if (
        !currentPassword ||
        !newPassword ||
        !confirmPassword
      ) {

        showPasswordMessage(
          "Please fill in all password fields.",
          "error"
        );

        return;
      }


      if (newPassword.length < 6) {

        showPasswordMessage(
          "New password must contain at least 6 characters.",
          "error"
        );

        return;
      }


      if (newPassword !== confirmPassword) {

        showPasswordMessage(
          "New passwords do not match.",
          "error"
        );

        return;
      }


      if (
        currentPassword === newPassword
      ) {

        showPasswordMessage(
          "New password must be different from your current password.",
          "error"
        );

        return;
      }


      // -------------------------------
      // DISABLE BUTTON
      // -------------------------------

      if (updatePasswordBtn) {

        updatePasswordBtn.disabled = true;

        updatePasswordBtn.textContent =
          "Updating...";
      }


      showPasswordMessage(
        "Updating your password...",
        "normal"
      );


      // -------------------------------
      // SEND TO BACKEND
      // -------------------------------

      try {

        const response =
          await fetch(
            "/api/change-password",
            {
              method: "POST",

              headers: {
                "Content-Type":
                  "application/json"
              },

              body: JSON.stringify({
                userId: userId,

                curr: currentPassword,

                newPass: newPassword
              })
            }
          );


        const data =
          await response.json();


        // -----------------------------
        // SUCCESS
        // -----------------------------

        if (
          response.ok &&
          data.ok
        ) {

          showPasswordMessage(
            "Password updated successfully.",
            "success"
          );


          pwdForm.reset();


          return;
        }


        // -----------------------------
        // BACKEND ERROR
        // -----------------------------

        showPasswordMessage(
          data.message ||
          "Unable to update password.",
          "error"
        );


      } catch (error) {

        console.error(
          "Password update error:",
          error
        );


        showPasswordMessage(
          "Network error. Please try again.",
          "error"
        );


      } finally {

        if (updatePasswordBtn) {

          updatePasswordBtn.disabled =
            false;

          updatePasswordBtn.textContent =
            "Update Password";
        }

      }

    }
  );



  // =======================================================
  // INITIAL LOAD
  // =======================================================

  loadUser();

  updateWishlistCount();

});