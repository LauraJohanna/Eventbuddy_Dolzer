import { model } from "./model/model.js";

/* Controller: verbindet Model und Views, hört auf CustomEvents (kommen aus den Views),
    ruft passende Model-Methoden auf
    Views schicken Events -> Controller reagiert ->
    Model ändert Daten -> Model feuert "model-changed".
 */
class Controller {
    constructor() {
        // Alle DOM-Referenzen holt man sich erst in init().
    }

    // holt sihc DOM Elemente (Views, Sidebar etc.), registriert
    // alle Event Listener und startet das Model
    init() {

        // Sidebar Navigation (links)
        this.sidebar = document.querySelector("app-sidebar");

        // Haupt-Views
        this.viewEvents = document.getElementById("view-events");
        this.viewParticipants = document.getElementById("view-participants");
        this.viewTags = document.getElementById("view-tags");

        // Overlays
        this.modal = document.getElementById("modal-dialog");
        this.drawer = document.getElementById("detail-drawer");

        // ----------------------------------------------------------
        // wenn Model seinen State ändert, bekommen alle Views den Snapshot
        // ----------------------------------------------------------

        model.addEventListener("model-changed", (e) => {
            // e.detail enthält den Snapshot (State)
            const state = e.detail;

            // Jede View bekommt den Snapshot und rendert sich selbst neu
            if (this.viewEvents) this.viewEvents.data = state;
            if (this.viewParticipants) this.viewParticipants.data = state;
            if (this.viewTags) this.viewTags.data = state;

            // Sichtbarkeit umschalten
            this.updateViewVisibility(state.activeView);

            // Sidebar Highlight setzen
            if (this.sidebar && typeof this.sidebar.setActive === "function") {
                this.sidebar.setActive(state.activeView);
            }
        });

        // ----------------------------------------------------------
        // Sidebar feuert "nav-change" -> activeView im Model setzen
        // ----------------------------------------------------------

        document.addEventListener("nav-change", (e) => {
            // e.detail ist z.B. "events" oder "participants" oder "tags"
            model.setActiveView(e.detail);

            // Modal oder Drawer schließen, damit nach Navigation nichts offen bleibt
            if (this.modal && typeof this.modal.close === "function") this.modal.close();
            if (this.drawer && typeof this.drawer.close === "function") this.drawer.close();
        });

        // ----------------------------------------------------------
        // EVENT ANLEGEN (2)
        // Event erstellen: EventList feuert "event-create", Modal wird geöffnet
        // ----------------------------------------------------------

        document.addEventListener("event-create", () => {
            // Teilnehmerliste wird fürs Modal benötigt
            const snap = model.getSnapshot();
            const participants = Array.isArray(snap.participants) ? snap.participants : [];

            // Modal öffnen (Create)
            if (this.modal && typeof this.modal.openCreateEvent === "function") {
                this.modal.openCreateEvent(participants);
            }
        });

        // ----------------------------------------------------------
        // Event auswählen: EventList feuert "event-select", Drawer öffnen
        // ----------------------------------------------------------

        document.addEventListener("event-select", (e) => {
            // ID kommt aus der View
            const eventId = e.detail;

            // Event aus dem Model holen
            const ev = model.getEventById(eventId);
            if (!ev) return;

            // Teilnehmerliste holen, um im Drawer Namen und Avatar anzuzeigen
            const snap = model.getSnapshot();
            const participants = Array.isArray(snap.participants) ? snap.participants : [];

            // Drawer öffnen
            if (this.drawer && typeof this.drawer.open === "function") {
                this.drawer.open(ev, participants);
            }
        });

        // ----------------------------------------------------------
        // Teilnehmer zuordnen: Drawer feuert "drawer-assign-participant"
        //  -> Model ändern -> Drawer neu öffnen aber aktualisiert
        // ----------------------------------------------------------

        document.addEventListener("drawer-assign-participant", (e) => {
            const eventId = e.detail.eventId;
            const participantId = e.detail.participantId;

            // Zuordnung im Model speichern
            model.assignParticipant(eventId, participantId);

            // Drawer refresh: Event + Teilnehmer neu holen und wieder öffnen
            const ev = model.getEventById(eventId);
            const snap = model.getSnapshot();
            const participants = Array.isArray(snap.participants) ? snap.participants : [];

            if (ev && this.drawer && typeof this.drawer.open === "function") {
                this.drawer.open(ev, participants);
            }
        });

        // ----------------------------------------------------------
        // Teilnehmer entfernen: Drawer feuert "drawer-unassign-participant"
        //    -> Model ändern -> Drawer neu öffnen
        // ----------------------------------------------------------

        document.addEventListener("drawer-unassign-participant", (e) => {
            const eventId = e.detail.eventId;
            const participantId = e.detail.participantId;

            // Entfernen im Model
            model.unassignParticipant(eventId, participantId);

            // Drawer refresh
            const ev = model.getEventById(eventId);
            const snap = model.getSnapshot();
            const participants = Array.isArray(snap.participants) ? snap.participants : [];

            if (ev && this.drawer && typeof this.drawer.open === "function") {
                this.drawer.open(ev, participants);
            }
        });

        // ----------------------------------------------------------
        // Event bearbeiten: Drawer feuert "event-edit" -> Modal im Edit Modus öffnen
        // ----------------------------------------------------------

        document.addEventListener("event-edit", (e) => {
            const eventId = e.detail;

            // Event Daten aus Model holen
            const ev = model.getEventById(eventId);
            if (!ev) return;

            // Teilnehmerliste fürs Modal
            const snap = model.getSnapshot();
            const participants = Array.isArray(snap.participants) ? snap.participants : [];

            // Modal öffnen (Edit)
            if (this.modal && typeof this.modal.openEditEvent === "function") {
                this.modal.openEditEvent(ev, participants);
            }
        });

        // ----------------------------------------------------------
        // Event löschen: Drawer feuert "event-delete" -> confirm ->
        // Model löschen -> Drawer schließen
        // ----------------------------------------------------------

        document.addEventListener("event-delete", (e) => {
            const eventId = e.detail;

            // Sicherheitsabfrage
            const ok = confirm("Event wirklich löschen?");
            if (!ok) return;

            // Löschen im Model
            model.deleteEvent(eventId);

            // Drawer schließen, weil das Event nicht mehr existiert
            if (this.drawer && typeof this.drawer.close === "function") {
                this.drawer.close();
            }
        });

        // ----------------------------------------------------------
        // Status toggle: Drawer feuert "event-status-toggle"
        //     -> Model update -> Drawer neu öffnen aber aktualisiert
        // ----------------------------------------------------------

        document.addEventListener("event-status-toggle", (e) => {
            const eventId = e.detail.eventId;
            const status = e.detail.status;

            // Status im Model ändern
            model.updateEvent(eventId, { status });

            // Drawer wird refreshed
            const ev = model.getEventById(eventId);
            const snap = model.getSnapshot();
            const participants = Array.isArray(snap.participants) ? snap.participants : [];

            if (ev && this.drawer && typeof this.drawer.open === "function") {
                this.drawer.open(ev, participants);
            }
        });

        // ----------------------------------------------------------
        // EVENT ANLEGEN (6)
        // Event speichern: Modal feuert "event-save"
        //  -> unterscheidet Create vs Edit
        // ----------------------------------------------------------

        document.addEventListener("event-save", (e) => {
            const data = e.detail;

            // "mode" sagt, ob create oder edit
            const mode = data.mode || "create";

            // imageFile ist ein File Objekt (aus <input type="file">)
            const file = data.imageFile;

            // Felder, die in create und edit gleich sind
            const basePayload = {
                title: data.title,
                date: data.date,
                time: data.time,
                location: data.location,
                description: data.description,
                tags: data.tags,
                participants: data.participants,
            };

            // -----------------------
            // EDIT: bestehendes Event ändern
            // -----------------------
            if (mode === "edit") {
                const eventId = data.eventId;

                // Wenn kein neues Bild gewählt wurde:
                // -> updateEvent mit existingImage (altes Bild beibehalten)
                if (!(file instanceof File) || file.size === 0) {
                    model.updateEvent(eventId, {
                        ...basePayload,
                        status: data.status,
                        image: data.existingImage || ""
                    });

                    // Modal schließen
                    if (this.modal && typeof this.modal.close === "function") this.modal.close();
                    return;
                }

                // Wenn ein neues Bild gewählt wurde:
                // -> FileReader liest die Datei als DataURL (base64 String)
                const reader = new FileReader();

                reader.onload = () => {
                    // reader.result enthält hier "data:image/...;base64,...."
                    model.updateEvent(eventId, {
                        ...basePayload,
                        status: data.status,
                        image: reader.result,
                    });

                    // Modal schließen
                    if (this.modal && typeof this.modal.close === "function") this.modal.close();
                };

                reader.onerror = () => alert("Bild konnte nicht gelesen werden.");

                // Startet das Lesen der Datei
                reader.readAsDataURL(file);
                return;
            }

            // -----------------------
            // CREATE: neues Event anlegen
            // -----------------------

            const createPayload = {
                ...basePayload,
                status: "geplant", // neuer Event ist immer geplant
                image: "",         // wird evtl. gleich gefüllt
            };

            // Wenn kein Bild gewählt wurde:
            // -> Event mit leerem Bild speichern
            if (!(file instanceof File) || file.size === 0) {
                model.addEvent(createPayload);
                if (this.modal && typeof this.modal.close === "function") this.modal.close();
                return;
            }

            // Wenn Bild gewählt:
            // -> FileReader lesen -> danach addEvent
            const reader = new FileReader();

            reader.onload = () => {
                createPayload.image = reader.result;
                model.addEvent(createPayload);
                if (this.modal && typeof this.modal.close === "function") this.modal.close();
            };

            reader.onerror = () => alert("Bild konnte nicht gelesen werden.");
            reader.readAsDataURL(file);
        });

        // ----------------------------------------------------------
        // Tag Aktionen
        // ----------------------------------------------------------

        // Tag hinzufügen
        document.addEventListener("tag-add-global", (e) => {
            model.addGlobalTag(e.detail);
        });

        // Tag umbenennen
        document.addEventListener("tag-rename-global", (e) => {
            model.renameGlobalTag(e.detail.oldTag, e.detail.newTag);
        });

        // Tag löschen (Model gibt false zurück, wenn Tag noch verwendet wird)
        document.addEventListener("tag-delete-global", (e) => {
            const ok = model.deleteGlobalTag(e.detail);
            if (!ok) {
                alert("Tag kann nicht gelöscht werden, weil es noch in Events verwendet wird.");
            }
        });

        // ----------------------------------------------------------
        // App Start: Model initialisieren
        // ----------------------------------------------------------
        model.init();
    }

    // schaltet die drei Hauptbereiche per CSS Klasse "hidden" um
    updateViewVisibility(activeView) {
        if (!this.viewEvents || !this.viewParticipants || !this.viewTags) return;

        // true => hidden hinzufügen, false => hidden entfernen
        this.viewEvents.classList.toggle("hidden", activeView !== "events");
        this.viewParticipants.classList.toggle("hidden", activeView !== "participants");
        this.viewTags.classList.toggle("hidden", activeView !== "tags");
    }
}

export const controller = new Controller();
