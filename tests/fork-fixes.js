const { expect } = require('chai');
const { loadWWebJS, MsgKey, makeMsg, makeMsgCollection } = require('./wa-page');
const Message = require('../src/structures/Message');

// Behaviour this fork adds on top of upstream. An upstream merge must not drop any of it.

const CHAT = '100@c.us';

describe('fork fixes', function () {
    afterEach(function () {
        delete global.window;
    });

    it('sendChatstate marks us available first and never unavailable', async function () {
        const calls = [];
        const record =
            (name) =>
            async (...args) =>
                calls.push([name, ...args]);
        const WWebJS = loadWWebJS(
            {},
            {
                WAWebWidFactory: { createWid: (id) => id },
                WAWebStreamModel: {
                    Stream: {
                        markAvailable: record('available'),
                        markUnavailable: record('unavailable'),
                    },
                },
                WAWebChatStateBridge: {
                    sendChatStateComposing: record('typing'),
                    sendChatStateRecording: record('recording'),
                    sendChatStatePaused: record('stop'),
                },
            },
        );
        for (const state of ['typing', 'recording', 'stop']) {
            await WWebJS.sendChatstate(state, CHAT);
        }
        const names = calls.map(([name]) => name);
        expect(names).to.include.members(['typing', 'recording', 'stop']);
        expect(names[0]).to.equal('available');
        expect(names).to.not.include('unavailable');
    });

    it('sendClearChat repaints the open chat', async function () {
        let resets = 0;
        const target = { id: CHAT, msgs: { reset: () => resets++ } };
        const WWebJS = loadWWebJS(
            {},
            { WAWebChatClearBridge: { sendClear: async () => {} } },
        );
        WWebJS.getChat = async () => target;
        await WWebJS.sendClearChat(CHAT);
        expect(resets).to.equal(1);
    });

    it('getContactModel survives a throwing getAlternateUserWid', function () {
        const WWebJS = loadWWebJS(
            {},
            {
                WAWebWidFactory: {
                    createWidFromWidLike: () => ({ isLid: () => false }),
                },
                WAWebApiContact: {
                    getAlternateUserWid: () => {
                        throw new Error('device wid');
                    },
                },
            },
        );
        const model = WWebJS.getContactModel({
            id: { _serialized: '9@lid', server: 'lid' },
            serialize: () => ({}),
        });
        expect(model.isBlocked).to.equal(false);
    });

    it('media reads find a message by key text when the direct lookup misses', async function () {
        const msg = makeMsg(new MsgKey(false, CHAT, 'M'), '');
        const Msg = makeMsgCollection({ loaded: [msg] });
        Msg.get = () => undefined;
        const WWebJS = loadWWebJS({ Msg });
        expect(await WWebJS.resolveMsgModelById(`false_${CHAT}_M`)).to.equal(
            msg,
        );
        expect(WWebJS.resolveMediaBlob.toString()).to.include(
            'resolveMsgModelById',
        );
    });

    it('downloadMedia passes a usable key when _serialized is missing', async function () {
        const asked = [];
        const message = Object.create(Message.prototype);
        Object.assign(message, {
            hasMedia: true,
            id: new MsgKey(false, CHAT, 'M'),
            client: {
                pupPage: {
                    evaluate: async (_fn, id) => {
                        asked.push(id);
                        return null;
                    },
                },
            },
        });
        await message.downloadMedia();
        expect(asked).to.deep.equal([`false_${CHAT}_M`]);
    });
});
