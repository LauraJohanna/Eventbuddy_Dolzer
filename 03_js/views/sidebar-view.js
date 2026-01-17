// Sidebar Navigation
// zeigt Navigation Buttons

class AppSidebar extends HTMLElement {
    connectedCallback() {
        // Sidebar HTML rendern
        this.innerHTML = `
      <div class="logo-area">
        <div class="logo-wrapper">
          <img class="logo-icon" src="./00_images/Logo.png" alt="EventBuddy Logo">
        </div>
      </div>

      <nav class="nav-list">
        <button class="nav-btn active" type="button" data-target="events">
          <img class="nav-icon" src="./00_images/Icons/Events.svg" alt="" aria-hidden="true">
          Events
        </button>

        <button class="nav-btn" type="button" data-target="participants">
          <img class="nav-icon" src="./00_images/Icons/Teilnehmer.svg" alt="" aria-hidden="true">
          Teilnehmer
        </button>

        <button class="nav-btn" type="button" data-target="tags">
          <img class="nav-icon" src="./00_images/Icons/Tags.svg" alt="" aria-hidden="true">
          Tags
        </button>
      </nav>

      <div class="user-profile">
        <div class="user-card">
          <img class="user-card__avatar" src="./00_images/Profilbilder/Admin.JPG" alt="" aria-hidden="true">
          <div class="user-card__info">
            <p>Laura Dolzer</p>
            <small>Admin</small>
          </div>
        </div>
      </div>
    `;

        // Für jeden Nav Button: clickhandler
        this.querySelectorAll(".nav-btn").forEach((btn) => {
            btn.addEventListener("click", () => {
                this.dispatchEvent(new CustomEvent("nav-change", { detail: btn.dataset.target, bubbles: true }));
            });
        });
    }

    // Markiert den aktiven Menüpunkt
    setActive(target) {
        this.querySelectorAll(".nav-btn").forEach((btn) => {
            btn.classList.toggle("active", btn.dataset.target === target);
        });
    }
}

customElements.define("app-sidebar", AppSidebar);
