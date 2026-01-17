// participant.js
// Repräsentiert einen Teilnehmer.

export default class Participant {
    #id;
    #name;
    #email;
    #avatar;

    constructor(id, name, email, avatar = "") {
        this.#id = Number(id);
        this.#name = String(name || "").trim();
        this.#email = String(email || "").trim();
        this.#avatar = String(avatar || "").trim();
    }

    // baut ein Participant Objekt aus JSON Daten
    static fromJSON(json) {
        if (!json) return null;

        const id = Number(json.id);
        const name = String(json.name || json.vorname || json.nachname || "").trim();
        const email = String(json.email || "").trim();
        const avatar = String(json.avatar || json.image || "").trim();

        if (!Number.isFinite(id) || !name) return null;
        return new Participant(id, name, email, avatar);
    }

    // Getter
    get id() {
        return this.#id;
    }

    get name() {
        return this.#name;
    }

    get email() {
        return this.#email;
    }

    get avatar() {
        return this.#avatar;
    }
}
