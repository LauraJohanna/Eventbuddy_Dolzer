// event-list-view.js
// zeigt die Event-Liste inkl. Filter (Status, Teilnehmer, Tags)
// feuert UI-Events nach außen (Controller reagiert darauf)
// bekommt Daten über: set data(state)  (state = Snapshot aus dem Model)

class EventList extends HTMLElement {
    // Controller setzt hier den aktuellen Snapshot rein
    // -> danach rendern wir sofort neu
    set data(state) {
        this.state = state; // Snapshot speichern
        this.render();      // UI neu zeichnen
    }

    // FILTEROPTION (1)
    // Wird aufgerufen, sobald <event-list> im DOM ist
    connectedCallback() {
        this.statusFilter = "all";
        this.tagFilter = "all";
        this.participantFilter = "all";

        // Erste Darstellung
        this.render();
    }

    // Baut das komplette HTML dieser View neu auf Basis des aktuellen state
    render() {
        // Falls noch kein Snapshot gesetzt wurde -> leere View
        if (!this.state) {
            this.innerHTML = "";
            return;
        }

        // Loading Screen (während JSON geladen wird)
        if (this.state.isLoading) {
            this.innerHTML = `
        <div class="fade-in">
          <div class="page-header">
            <div class="header-title">
              <h1>Meine Events</h1>
              <p class="muted">Lade Events ...</p>
            </div>
          </div>
        </div>
      `;
            return;
        }

        // Daten aus dem Snapshot holen
        const events = this.state.events || [];
        const participants = this.state.participants || [];

        // Alle Tags aus allen Events sammeln, damit der Tag-Filter befüllt werden kann
        const allTags = this.getAvailableTags(events);

        // Wir starten mit allen Events und reduzieren dann je nach Filter
        let filtered = events;

        // 1) Status Filter (geplant/abgeschlossen)
        if (this.statusFilter !== "all") {
            filtered = filtered.filter((e) => e.status === this.statusFilter);
        }

        // 2) Tag Filter (Event muss den ausgewählten Tag enthalten)
        if (this.tagFilter !== "all") {
            filtered = filtered.filter((e) => Array.isArray(e.tags) && e.tags.includes(this.tagFilter));
        }

        // 3) Teilnehmer Filter (Event muss diesen Teilnehmer enthalten)
        if (this.participantFilter !== "all") {
            const pid = Number(this.participantFilter);

            filtered = filtered.filter((e) => {
                const list = Array.isArray(e.participants) ? e.participants : [];

                // participants kann bei dir entweder [1,2] sein oder [{id:1},{id:2}]
                return list.some((p) => (typeof p === "number" ? p === pid : Number(p.id) === pid));
            });
        }

        // HTML der gesamten Seite aufbauen
        this.innerHTML = `
      <div class="fade-in">
        <div class="page-header">
          <div class="header-top">
            <div class="header-title">
              <h1>Meine Events</h1>
              <p>Was steht in nächster Zeit so an?</p>
            </div>

            <div class="create-btn-container">
              <button class="btn btn-primary" id="btn-create" type="button">
                + Neues Event
              </button>
            </div>
          </div>

          <div class="filter-bar">
            
            <!-- FILTEROPTION (2) -->
            <!-- Status Filter -->
            <select class="filter-select" id="status-filter">
              <option value="all" ${this.statusFilter === "all" ? "selected" : ""}>Alle Status</option>
              <option value="geplant" ${this.statusFilter === "geplant" ? "selected" : ""}>Geplant</option>
              <option value="abgeschlossen" ${this.statusFilter === "abgeschlossen" ? "selected" : ""}>Abgeschlossen</option>
            </select>

            <!-- Teilnehmer Filter -->
            <select class="filter-select" id="participant-filter">
              <option value="all" ${this.participantFilter === "all" ? "selected" : ""}>Alle Teilnehmer</option>
              ${participants
            .map((p) => `<option value="${p.id}" ${String(this.participantFilter) === String(p.id) ? "selected" : ""}>${p.name}</option>`)
            .join("")}
            </select>

            <!-- Tag Filter -->
            <select class="filter-select" id="tag-filter">
              <option value="all" ${this.tagFilter === "all" ? "selected" : ""}>Alle Tags</option>
              ${allTags.map((t) => `<option value="${t}" ${this.tagFilter === t ? "selected" : ""}>${t}</option>`).join("")}
            </select>

            <!-- Suchfeld -->
            <div class="search-wrapper">
              <input
                class="search-input"
                id="search"
                type="text"
                placeholder="Suchen..."
                readonly
                inputmode="none"
                aria-readonly="true"
              />
            </div>
          </div>
        </div>

        <!-- Event Cards -->
        <div class="event-grid">
          ${filtered.map((e) => this.renderCard(e)).join("")}
        </div>
    `;
        // EVENT ANLEGEN (1)
        // Button "Neues Event"
        this.querySelector("#btn-create").addEventListener("click", () => {
            this.dispatchEvent(new CustomEvent("event-create", { bubbles: true }));
        });

        // Filter ändern -> Filterwert speichern und neu rendern
        this.querySelector("#status-filter").addEventListener("change", (ev) => {
            this.statusFilter = ev.target.value;
            this.render();
        });

        this.querySelector("#participant-filter").addEventListener("change", (ev) => {
            this.participantFilter = ev.target.value;
            this.render();
        });

        this.querySelector("#tag-filter").addEventListener("change", (ev) => {
            this.tagFilter = ev.target.value;
            this.render();
        });

        // Klick auf Event-Card
        this.querySelectorAll("[data-event-id]").forEach((card) => {
            card.addEventListener("click", () => {
                const id = Number(card.dataset.eventId);
                this.dispatchEvent(new CustomEvent("event-select", { bubbles: true, detail: id }));
            });
        });
    }

    // Sammelt alle Tag-Namen aus allen Events und gibt sie sortiert zurück
    getAvailableTags(events) {
        const set = new Set();
        events.forEach((e) => (Array.isArray(e.tags) ? e.tags : []).forEach((t) => set.add(t)));
        return Array.from(set).sort();
    }

    // Rendert eine einzelne Event-Karte (für die Liste)
    renderCard(e) {
        // Eventbild
        const img = e.image

        // Status Badge
        const isPlanned = e.status === "geplant";
        const badgeText = isPlanned ? "Geplant" : "Abgeschlossen";
        const badgeClass = isPlanned ? "status-active" : "status-archived";

        // Tags: falls nicht vorhanden sonst leeres Array
        const tags = Array.isArray(e.tags) ? e.tags : [];

        // Icons
        const iconDate = "./00_images/Icons/Kalender.svg";
        const iconLocation = "./00_images/Icons/MapPin.svg";

        return `
      <div class="event-card" data-event-id="${e.id}">
        <div class="card-image-wrapper">
          <img src="${img}" class="card-image" alt="">
          <div class="card-overlay"></div>
          <span class="status-badge ${badgeClass}">${badgeText}</span>

          <div class="card-title-overlay">
            <h3 class="card-title">${e.title || ""}</h3>
          </div>
        </div>

        <div class="card-content">
          <div class="card-meta">
            <span class="meta-item">
              <img class="meta-icon" src="${iconDate}" alt="">
              <span class="muted">${e.date || ""}</span>
            </span>

            <span class="meta-item">
              <img class="meta-icon" src="${iconLocation}" alt="">
              <span class="muted">${e.location || ""}</span>
            </span>
          </div>

          ${
            tags.length
                ? `
             <div class="tag-row">
             ${tags.map((t) => `<span class="tag tag--small tag--no-click">${t}</span>`).join("")}
            </div>
               `
                : ""
        }
        </div>
      </div>
    `;
    }
}

customElements.define("event-list", EventList);
