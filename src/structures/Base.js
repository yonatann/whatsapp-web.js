'use strict';

/**
 * Represents a WhatsApp data structure
 */
class Base {
    constructor(client) {
        /**
         * The client that instantiated this
         * @readonly
         */
        Object.defineProperty(this, 'client', { value: client });
    }

    _clone() {
        return Object.assign(Object.create(this), this);
    }

    _patch(data) {
        return data;
    }

    /**
     * The serialized string of a WhatsApp id. Same rules as `window.WWebJS.getIdString`, which
     * lives in the page and cannot be shared with this side.
     * @param {object|string|null|undefined} id
     * @returns {string|undefined}
     */
    static _idString(id) {
        if (id == null) return undefined;
        if (typeof id === 'string') return id || undefined;
        if (typeof id._serialized === 'string') return id._serialized;
        if (typeof id.$1 === 'string') return id.$1;
        const text = String(id);
        return text && !text.startsWith('[object') ? text : undefined;
    }

    /**
     * Returns the id with `_serialized` always filled in. Message keys lost that field in July 2026.
     * The copy keeps the id's prototype, so `toString()` still works on it.
     * @param {object} id
     * @returns {object}
     */
    static _normalizeId(id) {
        if (!id || typeof id !== 'object' || id._serialized != null) return id;
        const _serialized = Base._idString(id);
        if (_serialized === undefined) return id;
        return Object.assign(Object.create(Object.getPrototypeOf(id)), id, {
            _serialized,
        });
    }
}

module.exports = Base;
