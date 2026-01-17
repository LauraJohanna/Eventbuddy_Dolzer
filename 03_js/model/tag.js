// tag.js
// Repräsentiert ein Tag.

export default class Tag {
    #name;

    constructor(name) {
        this.#name = Tag.normalizeName(name);
    }

    static normalizeName(name) {
        return String(name || "").trim();
    }

    static fromJSON(json) {
        if (!json) return null;
        const name = Tag.normalizeName(json.name ?? json);
        if (!name) return null;
        return new Tag(name);
    }

    // Getter
    get name() {
        return this.#name;
    }
}
