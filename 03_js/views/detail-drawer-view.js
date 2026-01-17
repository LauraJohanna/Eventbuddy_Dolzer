
class DetailDrawer extends HTMLElement {
    // Private Felder (nur innerhalb der Klasse verfügbar)

    // Merkt sich, welches Event gerade im Drawer geöffnet ist
    #eventId = null;

    // Merkt sich den Status, auf den beim Toggle gewechselt werden soll
    #nextStatus = null;

    // DOM-Referenzen (Backdrop und Panel)
    #backdrop = null;
    #panel = null;

    // wird aufgerufen, sobald <detail-drawer> im DOM ist

    connectedCallback() {
        // Grundgerüst des Drawers in den Light-DOM schreiben
        this.innerHTML = `
      <div class="drawer-backdrop" data-action="close"></div>
      <div class="drawer-panel"></div>
    `;

        // Referenzen auf die wichtigsten Elemente merken
        this.#backdrop = this.querySelector(".drawer-backdrop");
        this.#panel = this.querySelector(".drawer-panel");

        // EIN zentraler Click-Listener für alles im Drawer
        this.addEventListener("click", (e) => this.#onClick(e));
    }


    // macht den Drawer sichtbar
    open(eventItem, allParticipants = []) {
        // Drawer sichtbar machen (SCSS steuert Animation über Klassen)
        this.classList.add("active");
        // kleiner Delay, damit alles geladen ist.
        setTimeout(() => this.classList.add("open"), 10);

        // Aktuelle Event-ID merken
        this.#eventId = Number(eventItem?.id);

        // wenn geplant -> nextStatus ist abgeschlossen, sonst geplant
        const isPlanned = eventItem?.status === "geplant";
        this.#nextStatus = isPlanned ? "abgeschlossen" : "geplant";

        // Button-Text abhängig vom aktuellen Status
        const toggleText = isPlanned ? "Als abgeschlossen markieren" : "Als geplant markieren";

        // Bild aus dem Event
        const img = eventItem?.image || "";

        // participants im Event können bei dir zwei Formen haben:
        // 1) [1, 2, 3] (nur IDs)
        // 2) [{id:1, rsvp:"zugesagt"}, ...] (IDs + RSVP)
        const links = Array.isArray(eventItem?.participants) ? eventItem.participants : [];

        // assignedIds: nur IDs extrahieren (egal ob Zahl oder Objekt)
        const assignedIds = links
            .map((p) => (typeof p === "number" ? p : Number(p.id)))
            .filter(Boolean); // remove 0/NaN/null

        // rsvpById: Map bauen
        // Nur möglich, wenn links Objekte enthalten.
        const rsvpById = new Map(
            links
                .filter((x) => x && typeof x === "object")
                .map((x) => [Number(x.id), String(x.rsvp || "noch_nicht_gewaehlt")])
        );

        // assigned: echte Teilnehmerobjekte (Name/Avatar/Phone) plus rsvp dranhängen
        const assigned = assignedIds
            .map((id) => {
                const p = allParticipants.find((pp) => Number(pp.id) === Number(id));
                if (!p) return null;

                return {
                    ...p, // name, avatar, phone, etc.
                    rsvp: rsvpById.get(Number(id)) || "noch_nicht_gewaehlt", // RSVP aus Map oder default
                };
            })
            .filter(Boolean);

        // unassigned: alle Participants, die NICHT im Event sind
        const unassigned = allParticipants.filter((p) => !assignedIds.includes(Number(p.id)));

        // - alles wird neu gesetzt (innerHTML)
        this.#panel.innerHTML = `
      <div class="drawer-hero">
        <img class="drawer-image" src="${this.#escape(img)}" alt="">
        <div class="drawer-overlay"></div>

        <!-- close button -->
        <button class="drawer-close" type="button" data-action="close" aria-label="Schließen">×</button>

        <div class="drawer-title">
          <h2>${this.#escape(eventItem?.title || "")}</h2>
          <div class="drawer-meta">
            <span>${this.#escape(eventItem?.date || "")}</span>
            <span>${this.#escape(eventItem?.time || "")}</span>
          </div>
        </div>
      </div>

      <div class="drawer-content">
        <!-- Action Buttons -->
        <div class="drawer-actions">
          <button class="btn btn-secondary" data-action="edit" type="button">Bearbeiten</button>
          <button class="btn btn-secondary" data-action="delete" type="button">Löschen</button>
          <button class="btn btn-secondary" data-action="toggle-status" type="button">${this.#escape(toggleText)}</button>
        </div>

        <div class="info-block">
          <h3>Ort</h3>
          <p class="info-text">${this.#escape(eventItem?.location || "")}</p>
        </div>

        <div class="info-block">
          <h3>Beschreibung</h3>
          <p class="info-text">${this.#escape(eventItem?.description || "")}</p>
        </div>

        ${
            // Tags nur anzeigen, wenn welche vorhanden sind
            Array.isArray(eventItem?.tags) && eventItem.tags.length
                ? `
              <div class="tags-list">
                ${eventItem.tags.map((t) => `<span class="tag">${this.#escape(t)}</span>`).join("")}
              </div>
            `
                : ""
        }

        <!-- Gäste Header -->
        <div class="guest-list-header">
          <h3 class="guest-title">Gästeliste</h3>
          <span class="guest-count">${assigned.length}</span>
        </div>

        <!-- Dropdown + Add Button -->
        <div class="add-guest-wrapper">
          <select id="select-guest" class="select-input">
            <option value="">+ Hinzufügen...</option>
            ${unassigned.map((p) => `<option value="${p.id}">${this.#escape(p.name)}</option>`).join("")}
          </select>
          <button class="btn-add-inline" type="button" data-action="assign">Add</button>
        </div>

        <!-- Gäste Liste -->
        <div class="guest-list">
          ${
            assigned.length
                ? assigned.map((p) => this.#renderGuestItem(p)).join("")
                : `<p class="muted guest-empty">Noch keine Teilnehmer hinzugefügt.</p>`
        }
        </div>
      </div>
    `;
    }


    // schließt den Drawer
    close() {
        this.classList.remove("open");
        setTimeout(() => this.classList.remove("active"), 250);

        // Zustand zurücksetzen
        this.#eventId = null;
        this.#nextStatus = null;
    }

    // - zentraler Click Handler (Event Delegation)
    // - erkennt anhand von data-action oder data-pid, was der User wollte
    #onClick(e) {
        // 1) Alle Buttons/Aktionen, die data-action haben
        const actionEl = e.target.closest("[data-action]");

        if (actionEl) {
            const action = actionEl.dataset.action;

            // close: Drawer schließen
            if (action === "close") {
                this.close();
                return;
            }

            if (!Number.isFinite(this.#eventId)) return;

            // edit: an Controller melden
            if (action === "edit") {
                this.dispatchEvent(new CustomEvent("event-edit", {
                    bubbles: true,
                    detail: this.#eventId,
                }));
                return;
            }

            // delete: an Controller melden
            if (action === "delete") {
                this.dispatchEvent(new CustomEvent("event-delete", {
                    bubbles: true,
                    detail: this.#eventId,
                }));
                return;
            }

            // toggle-status: an Controller melden
            if (action === "toggle-status") {
                this.dispatchEvent(new CustomEvent("event-status-toggle", {
                    bubbles: true,
                    detail: { eventId: this.#eventId, status: this.#nextStatus },
                }));
                return;
            }

            // assign: Teilnehmer aus Dropdown hinzufügen
            if (action === "assign") {
                const select = this.#panel.querySelector("#select-guest");
                const pid = Number(select?.value);

                // wenn keine gültige Auswahl, dann nichts tun
                if (!pid) return;

                // an Controller melden: participantId zu eventId zuordnen
                this.dispatchEvent(new CustomEvent("drawer-assign-participant", {
                    bubbles: true,
                    detail: { eventId: this.#eventId, participantId: pid },
                }));
                return;
            }
        }

        // Teilnehmer entfernen
        const unassignBtn = e.target.closest("[data-pid]");
        if (unassignBtn) {
            if (!Number.isFinite(this.#eventId)) return;

            const pid = Number(unassignBtn.dataset.pid);
            if (!pid) return;

            // an Controller melden: participantId von eventId entfernen
            this.dispatchEvent(new CustomEvent("drawer-unassign-participant", {
                bubbles: true,
                detail: { eventId: this.#eventId, participantId: pid },
            }));
        }
    }

    // baut HTML für EINEN Gast in der Gästeliste
    #renderGuestItem(p) {
        const rsvp = String(p?.rsvp || "noch_nicht_gewaehlt");

        // rsvp
        const rsvpClass =
            rsvp === "zugesagt"
                ? "rsvp--yes"
                : rsvp === "abgesagt"
                    ? "rsvp--no"
                    : rsvp === "unentschlossen"
                        ? "rsvp--maybe"
                        : "rsvp--none";

        // rsvp-Text
        const rsvpLabel =
            rsvp === "zugesagt"
                ? "Zugesagt"
                : rsvp === "abgesagt"
                    ? "Abgesagt"
                    : rsvp === "unentschlossen"
                        ? "Unentschlossen"
                        : "Noch nicht gewählt";

        return `
      <div class="guest-item">
        <div class="guest-info">
          <img class="guest-avatar" src="${this.#escape(p?.avatar || "")}" alt="">
          <div>
            <span class="guest-name">${this.#escape(p?.name || "")}</span>

            <div class="guest-status-row">
              <span class="guest-status ${rsvpClass}">${this.#escape(rsvpLabel)}</span>
              ${p?.phone ? `<span class="guest-status status-gray">${this.#escape(p.phone)}</span>` : ""}
            </div>
          </div>
        </div>

        <!-- Entfernen-Button -->
        <button class="btn-unassign" type="button" data-pid="${this.#escape(String(p?.id || ""))}" aria-label="Entfernen">×</button>
      </div>
    `;
    }

    // schützt vor kaputtem HTML, wenn Text Sonderzeichen enthält (&, <, >, ", ')
    #escape(value) {
        return String(value ?? "")
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;")
            .replaceAll('"', "&quot;")
            .replaceAll("'", "&#039;");
    }
}

// Web Component registrieren
customElements.define("detail-drawer", DetailDrawer);
