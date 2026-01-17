// Teilnehmer-Liste

class ParticipantList extends HTMLElement {
    // Snapshot rein -> neu rendern
    set data(state) {
        this.state = state;
        this.render();
    }

    connectedCallback() {
        this.render();
    }

    render() {
        // kein state -> nichts anzeigen
        if (!this.state) {
            this.innerHTML = "";
            return;
        }

        // Teilnehmer aus Snapshot holen
        const participants = Array.isArray(this.state.participants) ? this.state.participants : [];

        // UI rendern
        this.innerHTML = `
      <div class="fade-in">
        <div class="page-header">
          <div class="header-top">
            <div class="header-title">
              <h1>Teilnehmer</h1>
              <p>Alle Kontakte.</p>
            </div>

            <div class="create-btn-container">
              <button id="btn-add-contact" class="btn btn-primary" type="button">
                + Neuer Kontakt
              </button>
            </div>
          </div>

          <div class="filter-bar">
            <div class="search-wrapper">
              <input
                id="search-participants"
                class="search-input"
                type="text"
                placeholder="Suchen..."
                readonly
                inputmode="none"
                aria-readonly="true"
              />
            </div>
          </div>
        </div>

        <div class="table-container">
          <table class="participant-table">
            <thead>
              <tr>
                <th class="participant-col-name">NAME</th>
              </tr>
            </thead>

            <tbody>
              ${
            participants.length
                ? participants.map((p) => this.renderRow(p)).join("")
                : `
                    <tr>
                      <td class="table-empty">Keine Teilnehmer vorhanden.</td>
                    </tr>
                  `
        }
            </tbody>
          </table>
        </div>
      </div>
    `;

        // bewusst keine Listener -> Buttons/Suche/Neuer Kontakt funktionieren nicht
    }

    // Rendert eine Tabellenzeile für einen Teilnehmer
    renderRow(p) {
        return `
      <tr class="participant-row">
        <td class="participant-cell participant-cell--name">
          <div class="user-cell">
            <img class="cell-avatar" src="${p.avatar || ""}" alt="">

            <div class="user-info">
              <strong class="user-name">${p.name || ""}</strong>
              <small class="muted user-sub">${p.phone || ""}</small>
            </div>

            <div class="user-actions" aria-hidden="true">
              <button type="button" class="btn btn-secondary participant-action-btn" tabindex="-1">
                Bearbeiten
              </button>

              <button type="button" class="btn btn-secondary participant-action-btn" tabindex="-1">
                Löschen
              </button>
            </div>
          </div>
        </td>
      </tr>
    `;
    }
}

customElements.define("participant-list", ParticipantList);
