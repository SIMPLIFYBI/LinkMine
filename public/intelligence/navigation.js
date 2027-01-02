(() => {
  for (const trigger of document.querySelectorAll(".ym-site button[aria-controls]")) {
    const dialog = document.getElementById(trigger.getAttribute("aria-controls"));
    trigger.addEventListener("click", () => dialog.showModal());
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog || event.target.closest("[data-dismiss],a")) dialog.close();
    });
    if (dialog.id === "ym-more") {
      window.matchMedia("(min-width: 64rem)").addEventListener("change", () => dialog.close());
    }
    window.addEventListener("pagehide", () => dialog.close());
  }
})();
