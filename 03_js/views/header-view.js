class AppMobileHeader extends HTMLElement {
    connectedCallback() {
        // du kannst das später noch ausbauen, fürs Erste nur sichtbar
        this.innerHTML = `
      <div style="display:flex;align-items:center;gap:12px;">
        <img src="./00_images/Logo.png" alt="EventBuddy" style="width:28px;height:28px;object-fit:contain;">
        <strong>EventBuddy</strong>
      </div>
    `;
    }
}
customElements.define("app-mobile-header", AppMobileHeader);
