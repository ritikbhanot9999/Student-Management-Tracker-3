document.addEventListener("DOMContentLoaded", () => {
  if (window.lucide) {
    window.lucide.createIcons();
  }

  // Re-initialize Lucide icons after HTMX swaps
  document.body.addEventListener("htmx:afterSwap", () => {
    if (window.lucide) {
      window.lucide.createIcons();
    }
  });

  // Live header clock
  const clockEl = document.getElementById("header-live-clock");
  if (clockEl) {
    const updateClock = () => {
      const now = new Date();
      clockEl.textContent = now.toLocaleString(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    };
    updateClock();
    setInterval(updateClock, 30000);
  }

  // Mobile sidebar drawer toggle
  const sidebar = document.getElementById("app-sidebar");
  const backdrop = document.getElementById("sidebar-backdrop");
  const openBtn = document.getElementById("mobile-menu-open");
  const closeBtn = document.getElementById("mobile-menu-close");

  const toggleDrawer = (open) => {
    if (!sidebar || !backdrop) return;
    if (open) {
      sidebar.classList.remove("-translate-x-full");
      backdrop.classList.remove("hidden");
    } else {
      sidebar.classList.add("-translate-x-full");
      backdrop.classList.add("hidden");
    }
  };

  if (openBtn) openBtn.addEventListener("click", () => toggleDrawer(true));
  if (closeBtn) closeBtn.addEventListener("click", () => toggleDrawer(false));
  if (backdrop) backdrop.addEventListener("click", () => toggleDrawer(false));

  // Notification dropdown toggle
  const notifBtn = document.getElementById("notif-toggle-btn");
  const notifMenu = document.getElementById("notif-dropdown");
  if (notifBtn && notifMenu) {
    notifBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      notifMenu.classList.toggle("hidden");
    });
    document.addEventListener("click", (e) => {
      if (!notifMenu.contains(e.target) && e.target !== notifBtn) {
        notifMenu.classList.add("hidden");
      }
    });
  }

  // Reusable confirmation modal for destructive POST forms
  const confirmModal = document.getElementById("confirm-action-modal");
  const confirmTitle = document.getElementById("confirm-modal-title");
  const confirmDesc = document.getElementById("confirm-modal-desc");
  const confirmCancel = document.getElementById("confirm-modal-cancel");
  const confirmProceed = document.getElementById("confirm-modal-proceed");
  let pendingForm = null;

  document.body.addEventListener("submit", (e) => {
    const form = e.target;
    if (form && form.dataset && form.dataset.confirm && form.dataset.confirmed !== "true") {
      e.preventDefault();
      pendingForm = form;
      if (confirmTitle) confirmTitle.textContent = form.dataset.confirmTitle || "Confirm Action";
      if (confirmDesc) confirmDesc.textContent = form.dataset.confirm;
      if (confirmModal) confirmModal.classList.remove("hidden");
    }
  });

  if (confirmCancel && confirmModal) {
    confirmCancel.addEventListener("click", () => {
      confirmModal.classList.add("hidden");
      pendingForm = null;
    });
  }
  if (confirmProceed && confirmModal) {
    confirmProceed.addEventListener("click", () => {
      if (pendingForm) {
        pendingForm.dataset.confirmed = "true";
        pendingForm.submit();
      }
      confirmModal.classList.add("hidden");
    });
  }
});
