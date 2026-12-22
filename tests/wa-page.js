// A small stand-in for WhatsApp Web's page, as read in build 2.3000.1060421151. Not a test file.
const { LoadUtils } = require('../src/util/Injected/Utils');

/** Message key: the text is in `$1`, returned by toString(). There is no `_serialized`. */
class MsgKey {
    constructor(fromMe, remote, id) {
        Object.assign(this, { fromMe, remote, id });
        this.$1 = `${fromMe}_${remote}_${id}`;
    }
    toString() {
        return this.$1;
    }
    static fromString(text) {
        const [fromMe, remote, id] = text.split('_');
        if (!id) throw new Error('invalid key');
        return new MsgKey(fromMe === 'true', remote, id);
    }
}

const makeMsg = (key, body) => ({
    id: key,
    body,
    serialize: () => ({ id: key, body }),
});

/** Msg collection whose database accepts string keys only, like IndexedDB. */
function makeMsgCollection({ loaded = [], stored = [] }) {
    const queried = [];
    return {
        queried,
        get: (k) => loaded.find((m) => String(m.id) === String(k)),
        getModelsArray: () => loaded,
        getMessagesById: async (keys) => {
            queried.push(...keys);
            for (const k of keys) {
                if (typeof k !== 'string') throw new Error('DataError');
            }
            return {
                messages: stored.filter((m) => keys.includes(String(m.id))),
            };
        },
    };
}

/** Run LoadUtils() against the given collections and modules. */
function loadWWebJS(collections, modules = {}) {
    const permissive = new Proxy({}, { get: () => () => undefined });
    const known = {
        WAWebCollections: collections,
        WAWebMsgKey: MsgKey,
        WALinkify: { findLinks: () => [] },
        ...modules,
    };
    global.window = { require: (name) => known[name] ?? permissive };
    LoadUtils();
    return global.window.WWebJS;
}

module.exports = { MsgKey, makeMsg, makeMsgCollection, loadWWebJS };
