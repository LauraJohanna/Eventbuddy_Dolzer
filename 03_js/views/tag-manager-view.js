// Tag Verwaltung View
// zeigt Tags, erlaubt Tag anlegen/umbenennen/löschen

class TagManager extends HTMLElement {
    // Snapshot setzen -> neu rendern
    set data(state) {
        this.state = state;
        this.render();
    }

    connectedCallback() {
        this.render();
    }

    render() {
        if (!this.state) {
            this.innerHTML = "";
            return;
        }

        const tags = Array.isArray(this.state.tags) ? this.state.tags : [];
        const events = Array.isArray(this.state.events) ? this.state.events : [];

        // ist ein Tag in irgendeinem Event verwendet?
        const isUsed = (tag) => events.some((e) => Array.isArray(e.tags) && e.tags.includes(tag));

        // UI rendern
        this.innerHTML = `
      <div class="fade-in">
        <div class="page-header">
          <div class="header-top">
            <div class="header-title">
              <h1>Tag Verwaltung</h1>
            </div>
          </div>
        </div>

        <div class="tag-manager-add">
          <input type="text" id="tag-input" placeholder="Neuer Tag...">
          <button id="btn-add" class="btn btn-primary" type="button">Hinzufügen</button>
        </div>

        <div class="tag-manager-container">
          ${
            tags.length
                ? tags
                    .map((t) => {
                        const used = isUsed(t);

                        return `
                      <div class="tag-manager-item">
                        <span>${t}</span>

                        <div style="display:flex; gap:8px; align-items:center;">
                          
                          ${used ? `<small class="muted">in Verwendung</small>` : ``}

                          <button class="btn btn-secondary btn-rename-tag" type="button" data-tag="${t}">
                            Bearbeiten
                          </button>

                          <button class="btn-delete-tag" type="button" data-tag="${t}" aria-label="Tag löschen">×</button>
                        </div>
                      </div>
                    `;
                    })
                    .join("")
                : `<p class="muted">Noch keine Tags vorhanden.</p>`
        }
        </div>
      </div>
    `;

        // Tag hinzufügen
        this.querySelector("#btn-add").addEventListener("click", () => {
            const val = this.querySelector("#tag-input").value.trim();
            if (!val) return;

            // Event nach außen -> Controller/Model fügt wirklich hinzu
            this.dispatchEvent(new CustomEvent("tag-add-global", { bubbles: true, detail: val }));

            // Input leeren
            this.querySelector("#tag-input").value = "";
        });

        // Tag umbenennen
        this.querySelectorAll(".btn-rename-tag").forEach((btn) => {
            btn.addEventListener("click", () => {
                const oldTag = btn.dataset.tag;

                // prompt = schnelle UI, aber ist ok für Prototyp
                const newTag = prompt(`Neuer Name für "${oldTag}":`, oldTag);
                if (newTag === null) return;

                const cleaned = String(newTag).trim();
                if (!cleaned || cleaned === oldTag) return;

                this.dispatchEvent(
                    new CustomEvent("tag-rename-global", {
                        bubbles: true,
                        detail: { oldTag, newTag: cleaned },
                    })
                );
            });
        });

        // Tag löschen
        this.querySelectorAll(".btn-delete-tag").forEach((btn) => {
            btn.addEventListener("click", () => {
                const tag = btn.dataset.tag;

                // UI Schutz: wenn Tag in Verwendung, nicht löschen
                if (isUsed(tag)) {
                    alert("Dieses Tag kann nicht gelöscht werden, weil es noch in Events verwendet wird.");
                    return;
                }

                const ok = confirm(`Tag "${tag}" wirklich löschen?`);
                if (!ok) return;

                this.dispatchEvent(new CustomEvent("tag-delete-global", { bubbles: true, detail: tag }));
            });
        });
    }
}

customElements.define("tag-manager", TagManager);
