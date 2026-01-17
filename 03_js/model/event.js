// event.js
// Repräsentiert ein Event in EventBuddy.

export default class EventItem {
    #id;
    #title;
    #date;
    #time;
    #location;
    #description;
    #status;
    #image;
    #tagNames;
    #participants;

    constructor(
        id,
        title,
        date,
        time,
        location,
        description,
        status = "geplant",
        image = "",
        tagNames = [],
        participants = []
    ) {
        this.#id = Number(id);
        this.#title = String(title || "").trim();
        this.#date = String(date || "").trim();
        this.#time = String(time || "").trim();
        this.#location = String(location || "").trim();
        this.#description = String(description || "").trim();

        // Status normalisieren
        const s = String(status || "").trim().toLowerCase();
        this.#status = (s === "abgeschlossen") ? "abgeschlossen" : "geplant";

        this.#image = String(image || "").trim();

        // Tags 0..n
        this.#tagNames = Array.isArray(tagNames) ? this.#normalizeTagArray(tagNames) : [];

        // Teilnehmer (IDs oder Objekte mit {id, rsvp})
        this.#participants = Array.isArray(participants) ? this.#normalizeParticipantArray(participants) : [];
    }

    // baut EventItem aus JSON
    static fromJSON(json) {
        if (!json) return null;

        const id = Number(json.id ?? Date.now());
        const title = String(json.title || json.name || "").trim();
        const date = String(json.date || "").trim();
        const time = String(json.time || "").trim();
        const location = String(json.location || "").trim();
        const description = String(json.description || "").trim();
        const status = String(json.status || "geplant").trim();
        const image = String(json.image || "").trim();

        const tags = json.tags ?? [];
        const participants = json.participants ?? [];

        // Required Felder
        if (!title || !date || !time || !location || !description) return null;

        return new EventItem(id, title, date, time, location, description, status, image, tags, participants);
    }

    // Hilfsfunktionen
    #normalizeTagArray(arr) {
        const clean = arr
            .map((t) => String(t ?? "").trim())
            .filter(Boolean);

        // Duplikate entfernen
        return Array.from(new Set(clean));
    }

    // RSVP normalisieren
    #normalizeRsvp(value) {
        const v = String(value ?? "").trim().toLowerCase();

        // erlaubte Werte:
        // zugesagt | abgesagt | unentschlossen | noch_nicht_gewaehlt
        if (v === "zugesagt") return "zugesagt";
        if (v === "abgesagt") return "abgesagt";
        if (v === "unentschlossen") return "unentschlossen";
        if (v === "noch_nicht_gewaehlt") return "noch_nicht_gewaehlt";

        // Fallback
        return "noch_nicht_gewaehlt";
    }

    // Nimmt: [1,2] oder [{id:1},{id:2,rsvp:"zugesagt"}]
    // und macht intern: [{id:1,rsvp:"..."}, ...] ohne Duplikate
    #normalizeParticipantArray(arr) {
        const map = new Map();

        for (const item of arr) {
            let id;
            let rsvp;

            if (typeof item === "number") {
                id = Number(item);
                rsvp = "noch_nicht_gewaehlt";
            } else if (typeof item === "object" && item !== null) {
                id = Number(item.id);
                rsvp = this.#normalizeRsvp(item.rsvp);
            } else {
                continue;
            }

            if (!Number.isFinite(id)) continue;

            // falls ID doppelt vorkommt, gewinnt "letzter Eintrag"
            map.set(id, { id, rsvp });
        }

        return Array.from(map.values());
    }

    // Getter
    get id() { return this.#id; }
    get title() { return this.#title; }
    get date() { return this.#date; }
    get time() { return this.#time; }
    get location() { return this.#location; }
    get description() { return this.#description; }
    get status() { return this.#status; }
    get image() { return this.#image; }
    get tags() { return [...this.#tagNames]; }

    // komplette Teilnehmer inkl. RSVP
    get participants() {
        return this.#participants.map((p) => ({ ...p }));
    }

    // Für bestehende Logik/Filter
    get participantIds() {
        return this.#participants.map((p) => p.id);
    }

    // Setter
    update(data) {
        const title = String(data?.title ?? this.#title ?? "").trim();
        const date = String(data?.date ?? this.#date ?? "").trim();
        const time = String(data?.time ?? this.#time ?? "").trim();
        const location = String(data?.location ?? this.#location ?? "").trim();
        const description = String(data?.description ?? this.#description ?? "").trim();

        if (!title || !date || !time || !location || !description) return false;

        this.#title = title;
        this.#date = date;
        this.#time = time;
        this.#location = location;
        this.#description = description;

        if (data?.status !== undefined) {
            const s = String(data.status || "").trim().toLowerCase();
            this.#status = (s === "abgeschlossen") ? "abgeschlossen" : "geplant";
        }

        if (data?.image !== undefined) {
            this.#image = String(data.image || "").trim();
        }

        if (data?.tags !== undefined) {
            this.#tagNames = Array.isArray(data.tags) ? this.#normalizeTagArray(data.tags) : [];
        }

        if (data?.participants !== undefined) {
            this.#participants = Array.isArray(data.participants)
                ? this.#normalizeParticipantArray(data.participants)
                : [];
        }

        return true;
    }

    // Teilnehmer Zuordnung
    addParticipant(participantId, rsvp = "noch_nicht_gewaehlt") {
        const pid = Number(participantId);
        if (!Number.isFinite(pid)) return false;

        if (this.#participants.some((p) => p.id === pid)) return false;

        this.#participants.push({ id: pid, rsvp: this.#normalizeRsvp(rsvp) });
        return true;
    }

    removeParticipant(participantId) {
        const pid = Number(participantId);
        const before = this.#participants.length;
        this.#participants = this.#participants.filter((p) => p.id !== pid);
        return this.#participants.length !== before;
    }

    setParticipantRsvp(participantId, rsvp) {
        const pid = Number(participantId);
        if (!Number.isFinite(pid)) return false;

        const norm = this.#normalizeRsvp(rsvp);
        const p = this.#participants.find((x) => x.id === pid);
        if (!p) return false;

        p.rsvp = norm;
        return true;
    }

    // Tag Zuordnung
    hasTag(tagName) {
        const t = String(tagName || "").trim();
        return t ? this.#tagNames.includes(t) : false;
    }

    replaceTag(oldName, newName) {
        const oldT = String(oldName || "").trim();
        const newT = String(newName || "").trim();
        if (!oldT || !newT) return false;

        let changed = false;
        this.#tagNames = this.#tagNames.map((t) => {
            if (t === oldT) {
                changed = true;
                return newT;
            }
            return t;
        });

        this.#tagNames = Array.from(new Set(this.#tagNames));
        return changed;
    }

    removeTag(tagName) {
        const t = String(tagName || "").trim();
        if (!t) return false;

        const before = this.#tagNames.length;
        this.#tagNames = this.#tagNames.filter((x) => x !== t);
        return this.#tagNames.length !== before;
    }
}
