class ModalDialog extends HTMLElement {
    connectedCallback() {
        this.addEventListener("click", (e) => {
            const closeEl = e.target.closest("[data-close='1']");
            if (closeEl) this.close();
        });

        this.close();
    }

    // EVENT ANLEGEN (3)
    openCreateEvent(allParticipants = []) {
        this._renderForm({
            mode: "create",
            title: "Neues Event",
            submitLabel: "Erstellen",
            eventItem: null,
            allParticipants,
        });
    }

    openEditEvent(eventItem, allParticipants = []) {
        this._renderForm({
            mode: "edit",
            title: "Event bearbeiten",
            submitLabel: "Speichern",
            eventItem,
            allParticipants,
        });
    }

    // EVENT ANLEGEN (4)
    _renderForm({ mode, title, submitLabel, eventItem, allParticipants }) {
        this.classList.add("active");

        const existingTags = eventItem && Array.isArray(eventItem.tags) ? eventItem.tags.join(", ") : "";
        const existingParticipants = Array.isArray(eventItem?.participants) ? eventItem.participants : [];
        const existingIds = existingParticipants
            .map((p) => (typeof p === "number" ? p : Number(p.id)))
            .filter(Boolean);

        this.innerHTML = `
      <div class="modal-backdrop" data-close="1"></div>

      <div class="modal-card">
        <div class="modal-header">
          <h3>${title}</h3>
          <button class="btn-icon" type="button" data-close="1" aria-label="Schließen">×</button>
        </div>

        <div class="modal-body">
          <div id="form-error" class="form-error hidden">
            Bitte fülle alle Pflichtfelder aus.
          </div>

          <form id="form-event" novalidate>
            <div class="form-group">
              <label class="form-label">Titel</label>
              <input class="form-input" name="title" required value="${eventItem?.title || ""}">
            </div>

            <div class="form-row">
              <div class="form-group" style="flex:1;">
                <label class="form-label">Datum</label>
                <input class="form-input" type="date" name="date" required value="${eventItem?.date || ""}">
              </div>
              <div class="form-group" style="width:120px;">
                <label class="form-label">Zeit</label>
                <input class="form-input" type="time" name="time" required value="${eventItem?.time || ""}">
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Ort</label>
              <input class="form-input" name="location" required value="${eventItem?.location || ""}">
            </div>

            <div class="form-group">
              <label class="form-label">Beschreibung</label>
              <textarea class="form-input" name="description" rows="3" required>${eventItem?.description || ""}</textarea>
            </div>

            <div class="form-group">
              <label class="form-label">Tags</label>
              <input class="form-input" name="tags" placeholder="z.B. Familie, Essen" value="${existingTags}">
            </div>

            <div class="form-group">
              <label class="form-label">Bild</label>
              <input class="file-input" type="file" name="imageFile" accept="image/*">
            </div>

            ${
            mode === "edit"
                ? `
              <div class="form-group">
                <label class="form-label">Status</label>
                <select class="form-input" name="status">
                  <option value="geplant" ${eventItem?.status === "geplant" ? "selected" : ""}>Geplant</option>
                  <option value="abgeschlossen" ${eventItem?.status === "abgeschlossen" ? "selected" : ""}>Abgeschlossen</option>
                </select>
              </div>
            `
                : `
              <div class="form-group">
                <label class="form-label">Status</label>
                <input class="form-input" value="Geplant" readonly>
              </div>
            `
        }

            ${
            // Gästeliste nur beim ERSTELLEN anzeigen
            mode === "create"
                ? `
              <div class="form-group">
                <label class="form-label">Gästeliste</label>

                <div class="form-row" style="align-items:flex-end;">
                  <div class="form-group" style="flex:1; margin-bottom:0;">
                    <select class="form-input" id="guest-select">
                      <option value="" selected>Teilnehmer auswählen ...</option>
                      ${allParticipants.map((p) => `<option value="${p.id}">${p.name}</option>`).join("")}
                    </select>
                  </div>

                  <div class="form-group" style="width:160px; margin-bottom:0;">
                    <button id="btn-add-guest" class="btn btn-secondary" type="button" style="width:100%;">
                      Hinzufügen
                    </button>
                  </div>
                </div>

                <div id="guest-chips" class="tag-input-container" style="margin-top:12px;"></div>
              </div>
            `
                : ""
        }

            <button class="btn btn-primary" type="submit" style="width:100%;">
              ${submitLabel}
            </button>
          </form>
        </div>
      </div>
    `;

        const form = this.querySelector("#form-event");
        const errorBox = this.querySelector("#form-error");

        // Teilnehmer bleiben beim Edit automatisch so wie sie sind
        // (werden im Drawer verwaltet)
        let selectedIds = [...existingIds];

        // Gästeliste UI nur wenn vorhanden (Create)
        const guestSelect = this.querySelector("#guest-select");
        const chipsWrap = this.querySelector("#guest-chips");
        const btnAddGuest = this.querySelector("#btn-add-guest");

        if (guestSelect && chipsWrap && btnAddGuest) {
            const renderChips = () => {
                chipsWrap.innerHTML = "";

                if (selectedIds.length === 0) {
                    chipsWrap.innerHTML = `<span class="muted" style="padding:6px 2px;">Noch keine Gäste ausgewählt.</span>`;
                    return;
                }

                selectedIds.forEach((id) => {
                    const p = allParticipants.find((x) => Number(x.id) === Number(id));
                    const name = p ? p.name : `#${id}`;

                    const chip = document.createElement("div");
                    chip.className = "tag-chip";
                    chip.innerHTML = `${name} <button type="button" data-remove="${id}" aria-label="Entfernen">×</button>`;
                    chipsWrap.appendChild(chip);
                });

                chipsWrap.querySelectorAll("button[data-remove]").forEach((b) => {
                    b.addEventListener("click", () => {
                        const id = Number(b.dataset.remove);
                        selectedIds = selectedIds.filter((x) => Number(x) !== id);
                        renderChips();
                    });
                });
            };

            btnAddGuest.addEventListener("click", () => {
                const pid = Number(guestSelect.value);
                if (!pid) return;

                if (!selectedIds.includes(pid)) selectedIds.push(pid);
                guestSelect.value = "";
                renderChips();
            });

            renderChips();
        }

        // EVENT ANLEGEN (5)
        form.addEventListener("submit", (e) => {
            e.preventDefault();

            if (!form.checkValidity()) {
                errorBox.classList.remove("hidden");
                form.reportValidity();
                return;
            }

            errorBox.classList.add("hidden");

            const fd = new FormData(form);
            const tags = String(fd.get("tags") || "")
                .split(",")
                .map((t) => t.trim())
                .filter(Boolean);

            const payload = {
                mode,
                eventId: eventItem?.id ?? null,
                title: fd.get("title"),
                date: fd.get("date"),
                time: fd.get("time"),
                location: fd.get("location"),
                description: fd.get("description"),
                tags,
                imageFile: fd.get("imageFile"),
                participants: selectedIds, // Edit: bleibt wie vorher, Create: aus Auswahl
                existingImage: eventItem?.image || "",
            };

            if (mode === "edit") {
                payload.status = fd.get("status") || "geplant";
            } else {
                payload.status = "geplant";
            }

            this.dispatchEvent(new CustomEvent("event-save", { bubbles: true, detail: payload }));
        });
    }

    close() {
        this.classList.remove("active");
        this.innerHTML = "";
    }
}

customElements.define("modal-dialog", ModalDialog);
