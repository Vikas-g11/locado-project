/* =========================================================
   ASHVIDHA — HELP & SUPPORT
   Complete Front-End JavaScript
   ========================================================= */


/* =========================================================
   CONFIGURATION
   ========================================================= */

/*
 * Change this one value when your real support email is ready.
 */
const SUPPORT_EMAIL = "help@ashvidha.com";


/* =========================================================
   DOM HELPERS
   ========================================================= */

const $ = (selector, parent = document) => {
  return parent.querySelector(selector);
};

const $$ = (selector, parent = document) => {
  return [...parent.querySelectorAll(selector)];
};


/* =========================================================
   GENERAL HELPERS
   ========================================================= */

function scrollToElement(element, offset = 0) {

  if (!element) {
    return;
  }

  const elementTop =
    element.getBoundingClientRect().top +
    window.scrollY;

  window.scrollTo({
    top: Math.max(0, elementTop - offset),
    behavior: "smooth"
  });
}


function setAriaExpanded(element, value) {

  if (!element) {
    return;
  }

  element.setAttribute(
    "aria-expanded",
    String(value)
  );
}


/* =========================================================
   FAQ SYSTEM
   ========================================================= */

/*
 * Behaviour:
 *
 * Question closed:
 *     Question +
 *
 * Question clicked:
 *     Question -
 *       Answer appears directly underneath
 *
 * Clicking another question:
 *     Previous closes
 *     New one opens
 *
 * Clicking the currently open question:
 *     It closes
 */

function setupFAQ() {

  const faqItems =
    $$(".faq-item");

  if (!faqItems.length) {
    return;
  }


  faqItems.forEach((item) => {

    const question =
      $(".faq-question", item);

    if (!question) {
      return;
    }


    /*
     * Make sure every FAQ starts closed
     * unless HTML specifically marks it open.
     */

    const initiallyOpen =
      item.classList.contains("open");

    setAriaExpanded(
      question,
      initiallyOpen
    );


    question.addEventListener(
      "click",
      () => {

        const isCurrentlyOpen =
          item.classList.contains("open");


        /*
         * Close every other FAQ.
         */

        faqItems.forEach((otherItem) => {

          if (otherItem === item) {
            return;
          }


          otherItem.classList.remove(
            "open"
          );


          const otherQuestion =
            $(".faq-question", otherItem);

          setAriaExpanded(
            otherQuestion,
            false
          );

        });


        /*
         * Toggle current FAQ.
         */

        const shouldOpen =
          !isCurrentlyOpen;


        item.classList.toggle(
          "open",
          shouldOpen
        );


        setAriaExpanded(
          question,
          shouldOpen
        );

      }
    );


    /*
     * Keyboard support.
     */

    question.addEventListener(
      "keydown",
      (event) => {

        if (
          event.key === "Enter" ||
          event.key === " "
        ) {

          event.preventDefault();

          question.click();

        }

      }
    );

  });

}


/* =========================================================
   OPEN A PARTICULAR FAQ
   ========================================================= */

function openFAQ(faqItem, shouldScroll = false) {

  if (!faqItem) {
    return;
  }


  const faqItems =
    $$(".faq-item");


  /*
   * Close all other questions.
   */

  faqItems.forEach((item) => {

    if (item === faqItem) {
      return;
    }


    item.classList.remove(
      "open"
    );


    const question =
      $(".faq-question", item);

    setAriaExpanded(
      question,
      false
    );

  });


  /*
   * Open requested question.
   */

  faqItem.classList.add(
    "open"
  );


  const question =
    $(".faq-question", faqItem);

  setAriaExpanded(
    question,
    true
  );


  /*
   * Scroll only when requested.
   */

  if (shouldScroll) {

    window.setTimeout(
      () => {

        scrollToElement(
          faqItem,
          85
        );

      },
      80
    );

  }

}


/* =========================================================
   HELP TOPIC CARDS
   ========================================================= */

/*
 * Example:
 *
 * Topic card:
 * data-topic="products"
 *
 * FAQ:
 * data-topic="products"
 *
 * Clicking the topic card finds the first
 * matching FAQ and opens it.
 */

function setupHelpTopics() {

  const cards =
    $$(".help-topic-card");

  if (!cards.length) {
    return;
  }


  cards.forEach((card) => {

    card.addEventListener(
      "click",
      () => {

        const topic =
          card.dataset.topic;


        if (!topic) {
          return;
        }


        const faqSection =
          $("#faq");


        if (!faqSection) {
          return;
        }


        const matchingFAQ =
          $(
            `.faq-item[data-topic="${CSS.escape(topic)}"]`
          );


        /*
         * Move to FAQ section first.
         */

        scrollToElement(
          faqSection,
          80
        );


        /*
         * Open matching question.
         */

        if (matchingFAQ) {

          window.setTimeout(
            () => {

              openFAQ(
                matchingFAQ,
                true
              );

            },
            300
          );

        }

      }
    );

  });

}


/* =========================================================
   SUPPORT FORM
   ========================================================= */

function setupSupportForm() {

  const form =
    $("#supportForm");

  if (!form) {
    return;
  }


  const nameInput =
    $("#supportName");

  const emailInput =
    $("#supportEmail");

  const issueInput =
    $("#supportIssue");

  const messageInput =
    $("#supportMessage");

  const counter =
    $("#messageCounter");

  const status =
    $("#supportFormStatus");


  /* =======================================================
     CHARACTER COUNTER
     ======================================================= */

  function updateCounter() {

    if (!messageInput || !counter) {
      return;
    }


    const length =
      messageInput.value.length;


    counter.textContent =
      `${length} / 1000`;


    /*
     * Optional visual warning near the limit.
     */

    counter.classList.remove(
      "near-limit",
      "at-limit"
    );


    if (length >= 1000) {

      counter.classList.add(
        "at-limit"
      );

    } else if (length >= 850) {

      counter.classList.add(
        "near-limit"
      );

    }

  }


  messageInput?.addEventListener(
    "input",
    updateCounter
  );


  updateCounter();


  /* =======================================================
     FIELD ERROR
     ======================================================= */

  function setFieldError(
    input,
    message
  ) {

    if (!input) {
      return;
    }


    const field =
      input.closest(
        ".form-field"
      );


    const error =
      $(
        `[data-error-for="${input.id}"]`
      );


    field?.classList.add(
      "has-error"
    );


    if (error) {

      error.textContent =
        message;

    }

  }


  function clearFieldError(
    input
  ) {

    if (!input) {
      return;
    }


    const field =
      input.closest(
        ".form-field"
      );


    const error =
      $(
        `[data-error-for="${input.id}"]`
      );


    field?.classList.remove(
      "has-error"
    );


    if (error) {

      error.textContent =
        "";

    }

  }


  function clearAllErrors() {

    [
      nameInput,
      emailInput,
      issueInput,
      messageInput
    ].forEach(
      clearFieldError
    );

  }


  /* =======================================================
     EMAIL VALIDATION
     ======================================================= */

  function isValidEmail(
    email
  ) {

    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      .test(email);

  }


  /* =======================================================
     FORM SUBMISSION
     ======================================================= */

  form.addEventListener(
    "submit",
    (event) => {

      event.preventDefault();


      clearAllErrors();


      if (status) {

        status.textContent =
          "";

        status.className =
          "form-status";

      }


      const name =
        nameInput?.value.trim() || "";


      const email =
        emailInput?.value.trim() || "";


      const issue =
        issueInput?.value.trim() || "";


      const message =
        messageInput?.value.trim() || "";


      let valid =
        true;


      /* ---------------------------------------------------
         NAME
         --------------------------------------------------- */

      if (name.length < 2) {

        setFieldError(
          nameInput,
          "Please enter your name."
        );

        valid =
          false;

      }


      /* ---------------------------------------------------
         EMAIL
         --------------------------------------------------- */

      if (!isValidEmail(email)) {

        setFieldError(
          emailInput,
          "Please enter a valid email address."
        );

        valid =
          false;

      }


      /* ---------------------------------------------------
         ISSUE
         --------------------------------------------------- */

      if (!issue) {

        setFieldError(
          issueInput,
          "Please select an issue."
        );

        valid =
          false;

      }


      /* ---------------------------------------------------
         MESSAGE
         --------------------------------------------------- */

      if (message.length < 10) {

        setFieldError(
          messageInput,
          "Please describe the problem in a little more detail."
        );

        valid =
          false;

      }


      if (message.length > 1000) {

        setFieldError(
          messageInput,
          "Message cannot be longer than 1000 characters."
        );

        valid =
          false;

      }


      /* ---------------------------------------------------
         STOP IF INVALID
         --------------------------------------------------- */

      if (!valid) {

        if (status) {

          status.textContent =
            "Please check the highlighted fields.";

          status.className =
            "form-status error";

        }


        const firstError =
          $(
            ".has-error input, .has-error select, .has-error textarea"
          );


        firstError?.focus();


        return;

      }


      /* ===================================================
         PREPARE SUPPORT EMAIL
         =================================================== */

      const subject =
        `Ashvidha Support — ${issue}`;


      const body =
`Hello Ashvidha Support,

Name: ${name}
Email: ${email}
Issue: ${issue}

Description:
${message}

--------------------------------
Sent from the Ashvidha Help & Support page.
`;


      const mailto =
        `mailto:${SUPPORT_EMAIL}` +
        `?subject=${encodeURIComponent(subject)}` +
        `&body=${encodeURIComponent(body)}`;


      /*
       * Show the message before opening
       * the user's email application.
       */

      if (status) {

        status.textContent =
          "Opening your email application...";

        status.className =
          "form-status success";

      }


      /*
       * Give the browser a moment to render
       * the status before changing location.
       */

      window.setTimeout(
        () => {

          window.location.href =
            mailto;

        },
        100
      );

    }
  );


  /* =======================================================
     CLEAR ERRORS WHILE USER CORRECTS INPUT
     ======================================================= */

  [
    nameInput,
    emailInput,
    issueInput,
    messageInput
  ].forEach((input) => {

    if (!input) {
      return;
    }


    input.addEventListener(
      "input",
      () => {

        clearFieldError(
          input
        );

      }
    );


    input.addEventListener(
      "change",
      () => {

        clearFieldError(
          input
        );

      }
    );

  });

}


/* =========================================================
   SUPPORT EMAIL
   ========================================================= */

function setupSupportEmail() {

  const emailLink =
    $("#supportEmailLink");

  const copyButton =
    $("#copyEmailBtn");

  const copyStatus =
    $("#copyStatus");


  /*
   * Put configured email into the page.
   */

  if (emailLink) {

    emailLink.textContent =
      SUPPORT_EMAIL;

    emailLink.href =
      `mailto:${SUPPORT_EMAIL}`;

  }


  /* =======================================================
     COPY EMAIL
     ======================================================= */

  copyButton?.addEventListener(
    "click",
    async () => {

      try {

        await navigator.clipboard.writeText(
          SUPPORT_EMAIL
        );


        if (copyStatus) {

          copyStatus.textContent =
            "Email copied.";

        }


      } catch (error) {

        /*
         * Clipboard can be blocked by
         * browser permissions.
         */

        if (copyStatus) {

          copyStatus.textContent =
            `Please copy: ${SUPPORT_EMAIL}`;

        }

      }


      window.setTimeout(
        () => {

          if (copyStatus) {

            copyStatus.textContent =
              "";

          }

        },
        2200
      );

    }
  );

}


/* =========================================================
   SEARCH OVERLAY
   ========================================================= */

function setupSearch() {

  const openButton =
    $("#helpSearchBtn");

  const overlay =
    $("#helpSearchOverlay");

  const closeButton =
    $("#helpSearchClose");

  const input =
    $("#helpSearchInput");

  const form =
    $("#helpSearchForm");


  /*
   * If this page doesn't contain
   * the search system, do nothing.
   */

  if (
    !openButton ||
    !overlay
  ) {

    return;

  }


  /* =======================================================
     OPEN SEARCH
     ======================================================= */

  function openSearch() {

    overlay.classList.remove(
      "hidden"
    );


    overlay.setAttribute(
      "aria-hidden",
      "false"
    );


    document.body.style.overflow =
      "hidden";


    window.setTimeout(
      () => {

        input?.focus();

      },
      60
    );

  }


  /* =======================================================
     CLOSE SEARCH
     ======================================================= */

  function closeSearch() {

    overlay.classList.add(
      "hidden"
    );


    overlay.setAttribute(
      "aria-hidden",
      "true"
    );


    document.body.style.overflow =
      "";

  }


  openButton.addEventListener(
    "click",
    openSearch
  );


  closeButton?.addEventListener(
    "click",
    closeSearch
  );


  /* =======================================================
     CLICK OUTSIDE SEARCH CARD
     ======================================================= */

  overlay.addEventListener(
    "click",
    (event) => {

      if (
        event.target === overlay
      ) {

        closeSearch();

      }

    }
  );


  /* =======================================================
     ESCAPE KEY
     ======================================================= */

  document.addEventListener(
    "keydown",
    (event) => {

      if (
        event.key === "Escape" &&
        !overlay.classList.contains(
          "hidden"
        )
      ) {

        closeSearch();

      }

    }
  );


  /* =======================================================
     SEARCH SUBMIT
     ======================================================= */

  form?.addEventListener(
    "submit",
    (event) => {

      event.preventDefault();


      const query =
        input?.value.trim() || "";


      if (!query) {

        input?.focus();

        return;

      }


      /*
       * Use your existing search page.
       */

      window.location.href =
        `/search.html?q=${encodeURIComponent(query)}`;

    }
  );

}


/* =========================================================
   SMOOTH INTERNAL LINKS
   ========================================================= */

function setupInternalLinks() {

  const links =
    $$(
      'a[href^="#"]'
    );


  links.forEach((link) => {

    link.addEventListener(
      "click",
      (event) => {

        const targetId =
          link.getAttribute(
            "href"
          );


        /*
         * Ignore empty anchors.
         */

        if (
          !targetId ||
          targetId === "#"
        ) {

          return;

        }


        const target =
          $(targetId);


        if (!target) {
          return;
        }


        event.preventDefault();


        scrollToElement(
          target,
          80
        );

      }
    );

  });

}


/* =========================================================
   FAQ INITIAL STATE
   ========================================================= */

function initializeFAQState() {

  const faqItems =
    $$(".faq-item");


  faqItems.forEach((item) => {

    const question =
      $(".faq-question", item);


    if (!question) {
      return;
    }


    const open =
      item.classList.contains(
        "open"
      );


    setAriaExpanded(
      question,
      open
    );

  });

}


/* =========================================================
   SEARCH INITIAL STATE
   ========================================================= */

function initializeSearchState() {

  const overlay =
    $("#helpSearchOverlay");


  if (!overlay) {
    return;
  }


  overlay.setAttribute(
    "aria-hidden",
    overlay.classList.contains(
      "hidden"
    )
      ? "true"
      : "false"
  );

}


/* =========================================================
   PAGE INITIALIZATION
   ========================================================= */

document.addEventListener(
  "DOMContentLoaded",
  () => {

    /*
     * FAQ
     */
    initializeFAQState();

    setupFAQ();


    /*
     * Help topic cards
     */
    setupHelpTopics();


    /*
     * Support form
     */
    setupSupportForm();


    /*
     * Support email
     */
    setupSupportEmail();


    /*
     * Search
     */
    initializeSearchState();

    setupSearch();


    /*
     * Internal links
     */
    setupInternalLinks();

  }
);