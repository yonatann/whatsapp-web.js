const { expect } = require('chai');
const { loadWWebJS, MsgKey, makeMsg, makeMsgCollection } = require('./wa-page');
const Base = require('../src/structures/Base');
const Reaction = require('../src/structures/Reaction');
const GroupChat = require('../src/structures/GroupChat');
const Contact = require('../src/structures/Contact');

const CHAT = '100@c.us';
const page = { pupPage: { evaluate: async (fn, ...args) => fn(...args) } };

const chat = (name, extra = {}) => ({
    id: { _serialized: `${name}@c.us` },
    formattedTitle: name,
    serialize: () => ({ msgs: [] }),
    ...extra,
});
const brokenChat = chat('broken', {
    serialize: () => {
        throw new Error('broken');
    },
});

describe('models of current WhatsApp Web', function () {
    describe('injected models', function () {
        afterEach(function () {
            delete global.window;
        });

        it('getChats keeps the good chats when one fails', async function () {
            const WWebJS = loadWWebJS({
                Chat: {
                    getModelsArray: () => [chat('a'), brokenChat, chat('b')],
                },
            });
            const titles = (await WWebJS.getChats()).map(
                (c) => c.formattedTitle,
            );
            expect(titles).to.deep.equal(['a', 'b']);
        });

        it('getChats rejects when every chat fails, and allows an empty account', async function () {
            let chats = [brokenChat];
            const WWebJS = loadWWebJS({
                Chat: { getModelsArray: () => chats },
            });
            const error = await WWebJS.getChats().catch((e) => e);
            expect(error.message).to.equal('broken');
            chats = [];
            expect(await WWebJS.getChats()).to.deep.equal([]);
        });

        it('keeps the loaded group data when a refresh fails', async function () {
            const WWebJS = loadWWebJS(
                {
                    GroupMetadata: {
                        update: async () => {
                            throw new Error('offline');
                        },
                    },
                },
                { WAWebLidMigrationUtils: { toPn: () => null } },
            );
            const model = await WWebJS.getChatModel(
                chat('group', {
                    groupMetadata: {
                        announce: true,
                        serialize: () => ({ participants: [{ id: 'p' }] }),
                    },
                }),
            );
            expect(model.isGroup).to.equal(true);
            expect(model.isReadOnly).to.equal(true);
            expect(model.groupMetadata.participants).to.have.length(1);
        });

        it('getMessageModel fills in id._serialized', function () {
            const WWebJS = loadWWebJS({ Msg: makeMsgCollection({}) });
            const key = new MsgKey(true, CHAT, 'AAA');
            const text = `true_${CHAT}_AAA`;
            expect(
                WWebJS.getMessageModel(makeMsg(key, 'x')).id._serialized,
            ).to.equal(text);

            key.remote = { _serialized: CHAT };
            const { id } = WWebJS.getMessageModel(makeMsg(key, 'x'));
            expect(id._serialized).to.equal(text);
            expect(id.remote).to.equal(CHAT);
        });
    });

    describe('structures on current WhatsApp Web', function () {
        afterEach(function () {
            delete global.window;
        });

        it('normalized keys have _serialized and a working toString()', function () {
            const text = `true_${CHAT}_AAA`;
            const id = Base._normalizeId(new MsgKey(true, CHAT, 'AAA'));
            expect(id._serialized).to.equal(text);
            expect(String(id)).to.equal(text);
            const reaction = new Reaction(page, {
                msgKey: new MsgKey(true, CHAT, 'R'),
                parentMsgKey: { $1: text },
            });
            expect(reaction.id._serialized).to.equal(`true_${CHAT}_R`);
            expect(reaction.msgId._serialized).to.equal(text);
        });

        it('sets a group description with either signature', async function () {
            const calls = [];
            const forms = [
                async (args) => calls.push(args),
                async (groupWid, desc, newDescId, prevDescId) =>
                    calls.push({ groupWid, desc, newDescId, prevDescId }),
            ];
            for (const setGroupDescription of forms) {
                loadWWebJS(
                    {},
                    {
                        WAWebWidFactory: { createWid: (id) => id },
                        WAWebMsgKey: { newId: async () => 'new' },
                        WAWebGroupModifyInfoJob: { setGroupDescription },
                    },
                );
                window.WWebJS.getChat = async () => ({
                    groupMetadata: { descId: 'old' },
                });
                const group = Object.create(GroupChat.prototype);
                Object.assign(group, {
                    client: page,
                    id: { _serialized: 'g@g.us' },
                    groupMetadata: {},
                });
                expect(await group.setDescription('text')).to.equal(true);
            }
            expect(calls[0]).to.deep.equal({
                groupWid: 'g@g.us',
                desc: 'text',
                newDescId: 'new',
                prevDescId: 'old',
            });
            expect(calls[1]).to.deep.equal(calls[0]);
        });

        it('reads the about text from the new and the old module', async function () {
            const contact = Object.create(Contact.prototype);
            Object.assign(contact, { client: page, id: { _serialized: CHAT } });
            const wid = { WAWebWidFactory: { createWid: (id) => id } };
            loadWWebJS(
                {},
                {
                    ...wid,
                    WAWebContactStatusBridge: {},
                    WAWebContactTextStatusBridge: {
                        getTextStatus: async () => ({ text: 'new' }),
                    },
                },
            );
            expect(await contact.getAbout()).to.equal('new');
            loadWWebJS(
                {},
                {
                    ...wid,
                    WAWebContactStatusBridge: {
                        getStatus: async () => ({ status: 'old' }),
                    },
                },
            );
            expect(await contact.getAbout()).to.equal('old');
        });
    });
});
