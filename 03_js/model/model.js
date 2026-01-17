// model.js
// Zentrales App-Model im MVC Muster.
// Aufgabe: Daten laden, State halten, Aktionen anbieten, UI über Events informieren.

import EventItem from "./event.js";
import Participant from "./participant.js";
import Tag from "./tag.js";

export class AppModel extends EventTarget {
    #activeView; // welche Ansicht gerade aktiv ist (Events oder Participants)
    #events;
    #participants;
    #customTags;
    #isLoading;
    #error; // Fehlermeldung falls JSON Laden fehlschlägt

    constructor() {
        super(); // wichtig: EventTarget initialisieren

        this.#activeView = "events";
        this.#events = [];
        this.#participants = [];
        this.#customTags = [];
        this.#isLoading = true;
        this.#error = null;
    }

    // Init + Snapshot
    async init() {
        // UI informieren: wir laden jetzt
        this.#isLoading = true;
        this.#error = null;
        this.#notify();

        try {
            // parallel laden (schneller als nacheinander)
            const [eventsRes, partsRes] = await Promise.all([
                fetch("../../04_json/events.json"),
                fetch("../../04_json/participants.json"),
            ]);

            // wenn Datei nicht erreichbar -> Fehler setzen
            if (!eventsRes.ok) throw new Error(`events.json konnte nicht geladen werden (${eventsRes.status})`);
            if (!partsRes.ok) throw new Error(`participants.json konnte nicht geladen werden (${partsRes.status})`);

            // JSON parsen (in brauchbare Formumwandeln)
            const [eventsRaw, participantsRaw] = await Promise.all([
                eventsRes.json(),
                partsRes.json(),
            ]);

            // Participant Objekte erzeugen
            this.#participants = (Array.isArray(participantsRaw) ? participantsRaw : [])
                .map((p) => Participant.fromJSON(p))
                .filter(Boolean); // falls fromJSON null zurückgibt, rausfiltern

            // EventItem Objekte erzeugen
            this.#events = (Array.isArray(eventsRaw) ? eventsRaw : [])
                .map((e) => EventItem.fromJSON(e))
                .filter(Boolean);

        } catch (err) {
            // Fehlertext speichern
            this.#error = err?.message ?? String(err);
        } finally {
            // Ladephase beendet, Seite updaten
            this.#isLoading = false;
            this.#notify();
        }
    }

    setActiveView(view) {
        // wenn gleiche View, nichts tun
        if (!view || this.#activeView === view) return;

        // neue View setzen und Seite updaten
        this.#activeView = view;
        this.#notify();
    }

    getSnapshot() {
        // Snapshot ist eine einfache Struktur (Plain Objects)
        // Views arbeiten so ohne Domain-Klassen direkt zu verändern.
        return {
            activeView: this.#activeView,
            events: this.#events.map((e) => this.#toEventPlain(e)),
            participants: this.#participants.map((p) => this.#toParticipantPlain(p)),
            tags: this.getAllTags(),     // tags werden live berechnet (customTags + event.tags)
            isLoading: this.#isLoading,
            error: this.#error,
        };
    }

    // Events
    getEventById(id) {
        // ID robust nach Number umwandeln
        const idNum = Number(id);
        if (!Number.isFinite(idNum)) return null;

        // EventItem mit passender ID suchen
        return this.#events.find((e) => e.id === idNum) || null;
    }

    // EVENT ANLEGEN (7)
    addEvent(data) {
        // Required Felder prüfen/trimmen
        const req = this.#requiredFromData(data);
        if (!req) return false;

        // EventItem erzeugen
        const candidate = EventItem.fromJSON({
            id: Date.now(), // schnelle eindeutige ID
            title: req.title,
            date: req.date,
            time: req.time,
            location: req.location,
            description: req.description,
            status: "geplant", // Geplant ist standardmäßig
            tags: Array.isArray(data?.tags) ? data.tags : [],
            participants: Array.isArray(data?.participants) ? data.participants : [],
            image: String(data?.image || "").trim(),
        });

        if (!candidate) return false;

        // gleiches Verhalten: neueste Events oben
        this.#events.unshift(candidate);

        // Seite updaten
        this.#notify();
        return true;
    }

    // Event bearbeiten
    updateEvent(eventId, data) {
        const ev = this.getEventById(eventId);
        if (!ev) return false;

        // Required Felder: wenn nicht in data -> fallback auf bestehende Werte aus ev
        const req = this.#requiredFromData(data, ev);
        if (!req) return false;

        // Sonderfall: participants kommen manchmal nur als [ids]
        // -> RSVP darf beim Update nicht verloren gehen
        const participantsPayload =
            (data?.participants !== undefined)
                ? this.#mergeParticipantIdsWithExistingRsvp(data.participants, ev.participants)
                : undefined;

        // Domain-Methode update führt Validierung und Update durch
        const ok = ev.update({
            title: req.title,
            date: req.date,
            time: req.time,
            location: req.location,
            description: req.description,
            status: (data?.status !== undefined) ? data.status : undefined,
            tags: (data?.tags !== undefined) ? data.tags : undefined,
            participants: participantsPayload,
            image: (data?.image !== undefined) ? data.image : undefined,
        });

        if (!ok) return false;

        this.#notify();
        return true;
    }

    // Event entfernen
    deleteEvent(eventId) {
        const idNum = Number(eventId);
        const before = this.#events.length;

        this.#events = this.#events.filter((e) => e.id !== idNum);

        // nur neu rendern, wenn wirklich gelöscht wurde
        const changed = this.#events.length !== before;
        if (changed) this.#notify();
        return changed;
    }

    // Teilnehmer zu einem Event hinzufügen
    assignParticipant(eventId, participantId) {
        const ev = this.getEventById(eventId);
        if (!ev) return false;

        const pid = Number(participantId);
        if (!Number.isFinite(pid)) return false;

        // Domain-Methode: fügt Participant hinzu, Default RSVP "noch_nicht_gewaehlt"
        const ok = ev.addParticipant(pid, "noch_nicht_gewaehlt");
        if (!ok) return false;

        this.#notify();
        return true;
    }

    // Teilnehmer vom Event entfernen
    unassignParticipant(eventId, participantId) {
        const ev = this.getEventById(eventId);
        if (!ev) return false;

        const ok = ev.removeParticipant(participantId);
        if (!ok) return false;

        this.#notify();
        return true;
    }

    // RSVP Status für einen Teilnehmer setzen
    setParticipantRsvp(eventId, participantId, rsvp) {
        const ev = this.getEventById(eventId);
        if (!ev) return false;

        const ok = ev.setParticipantRsvp(participantId, rsvp);
        if (!ok) return false;

        this.#notify();
        return true;
    }

    // Tags
    getAllTags() {
        const set = new Set();

        // Custom Tags reinnehmen
        this.#customTags.forEach((t) => {
            const v = Tag.normalizeName(t);
            if (v) set.add(v);
        });

        // Tags aus Events reinnehmen
        this.#events.forEach((e) => {
            e.tags.forEach((t) => {
                const v = Tag.normalizeName(t);
                if (v) set.add(v);
            });
        });

        // sortiert zurückgeben für Seite
        return Array.from(set).sort((a, b) => a.localeCompare(b, "de"));
    }

    addGlobalTag(tag) {
        const t = Tag.normalizeName(tag);
        if (!t) return false;

        // wenn Tag schon irgendwo existiert (custom oder in Events), dann nicht doppelt
        if (this.getAllTags().includes(t)) return false;

        this.#customTags.push(t);
        this.#notify();
        return true;
    }

    // Tag beareiten/umbenennen
    renameGlobalTag(oldTag, newTag) {
        const oldT = Tag.normalizeName(oldTag);
        const newT = Tag.normalizeName(newTag);
        if (!oldT || !newT) return false;
        if (oldT === newT) return false;

        // in allen Events Tag ersetzen
        this.#events.forEach((e) => e.replaceTag(oldT, newT));

        // in customTags ersetzen
        this.#customTags = this.#customTags.map((t) =>
            (Tag.normalizeName(t) === oldT ? newT : t)
        );

        // Duplikate vermeiden (Set)
        this.#customTags = Array.from(
            new Set(this.#customTags.map((t) => Tag.normalizeName(t)).filter(Boolean))
        );

        this.#notify();
        return true;
    }

    // Tag löschen
    deleteGlobalTag(tag) {
        const t = Tag.normalizeName(tag);
        if (!t) return false;

        // darf nicht gelöscht werden, wenn ein Event den Tag verwendet
        if (this.#events.some((e) => e.hasTag(t))) return false;

        // aus customTags entfernen
        this.#customTags = this.#customTags.filter((x) => Tag.normalizeName(x) !== t);

        this.#notify();
        return true;
    }

    // =============================

    /* User klickt, Controller ruft Model Methode, Model ändert State, #notify(),
    Snapshot wird verschickt, UI rendert neu */
    #notify() {
        this.dispatchEvent(new CustomEvent("model-changed", { detail: this.getSnapshot() }));
    }

    // Domain-Objekt -> Plain Object für View
    #toParticipantPlain(p) {
        return {
            id: p.id,
            name: p.name,
            email: p.email,
            phone: "",     // deine UI erwartet phone, Participant hat es nicht -> bleibt leer
            avatar: p.avatar,
        };
    }

    // Domain-Objekt -> Plain Object für View
    #toEventPlain(e) {
        return {
            id: e.id,
            title: e.title,
            date: e.date,
            time: e.time,
            location: e.location,
            description: e.description,
            status: e.status,
            tags: e.tags,
            participants: e.participants, // [{id, rsvp}]
            image: e.image,
        };
    }

    /* schaut: kommt der Wert aus dem Formular?, wenn nicht → nimm den alten Wert vom Event,
    trimmt Leerzeichen, prüft ob etwas fehlt */
    #requiredFromData(data, fallbackEvent = null) {
        const title = String(data?.title ?? fallbackEvent?.title ?? "").trim();
        const date = String(data?.date ?? fallbackEvent?.date ?? "").trim();
        const time = String(data?.time ?? fallbackEvent?.time ?? "").trim();
        const location = String(data?.location ?? fallbackEvent?.location ?? "").trim();
        const description = String(data?.description ?? fallbackEvent?.description ?? "").trim();

        // wenn eines fehlt -> ungültig
        if (!title || !date || !time || !location || !description) return null;
        return { title, date, time, location, description };
    }

    // Zweck: Wenn Seite nur [ids] liefert, dann RSVP Werte aus existingParticipants behalten
    // Soll immer als [{id, rsvp}] zurückgeben
    #mergeParticipantIdsWithExistingRsvp(list, existingParticipants) {

        // Map: id -> rsvp vom bestehenden Event
        const existingMap = new Map(
            (Array.isArray(existingParticipants) ? existingParticipants : [])
                .filter((p) => p && Number.isFinite(Number(p.id)))
                .map((p) => [Number(p.id), String(p.rsvp || "noch_nicht_gewaehlt")])
        );

        // Map zum Duplikate entfernen
        const out = new Map();
        const arr = Array.isArray(list) ? list : [];

        for (const item of arr) {
            let id;
            let rsvp;

            // Fall 1: Seite liefert nur eine Zahl
            if (typeof item === "number") {
                id = Number(item);
                rsvp = existingMap.get(id) ?? "noch_nicht_gewaehlt";
            }
            // Fall 2: Siete liefert Objekt {id, rsvp?}
            else if (typeof item === "object" && item !== null) {
                id = Number(item.id);
                rsvp = (item.rsvp !== undefined)
                    ? String(item.rsvp)
                    : (existingMap.get(id) ?? "noch_nicht_gewaehlt");
            } else {
                continue;
            }

            if (!Number.isFinite(id)) continue;

            // pro ID genau 1 Eintrag
            out.set(id, { id, rsvp });
        }

        return Array.from(out.values());
    }
}

// erzeugt das eine Model Objekt für die ganze App und exportiert es,
// damit überall derselbe State verwendet wird
export const model = new AppModel();
