const { expect } = require('chai');
const { loadWWebJS, MsgKey, makeMsg, makeMsgCollection } = require('./wa-page');

// Since July 2026 a message key has no `_serialized`. getChatModel looked up the chat's last
// message by that field, so WhatsApp's database got `undefined`, threw, and the whole chat failed.

const CHAT = '100@c.us';

function makeChat(lastReceivedKey) {
    return {
        id: { _serialized: CHAT },
        formattedTitle: 'chat',
        lastReceivedKey,
        serialize: () => ({ id: { _serialized: CHAT }, msgs: [{}] }),
    };
}

describe('ids of current WhatsApp Web', function () {
    describe('getChatModel last message', function () {
        afterEach(function () {
            delete global.window;
        });

        it('finds a last message that is only in the database', async function () {
            const key = new MsgKey(false, CHAT, 'AAA');
            const WWebJS = loadWWebJS({
                Msg: makeMsgCollection({ stored: [makeMsg(key, 'hello')] }),
            });
            const model = await WWebJS.getChatModel(makeChat(key));
            expect(model.lastMessage.body).to.equal('hello');
        });

        it('returns the chat without a last message when it cannot be read', async function () {
            const Msg = makeMsgCollection({});
            Msg.getMessagesById = async () => {
                throw new Error('DataError');
            };
            const WWebJS = loadWWebJS({ Msg });
            const model = await WWebJS.getChatModel(
                makeChat(new MsgKey(false, CHAT, 'AAA')),
            );
            expect(model.formattedTitle).to.equal('chat');
            expect(model.lastMessage).to.equal(null);
        });

        it('does not query the database when the chat has no last key', async function () {
            const Msg = makeMsgCollection({});
            const WWebJS = loadWWebJS({ Msg });
            const model = await WWebJS.getChatModel(makeChat(undefined));
            expect(model.lastMessage).to.equal(null);
            expect(Msg.queried).to.deep.equal([]);
        });
    });

    describe('getIdString', function () {
        afterEach(function () {
            delete global.window;
        });

        it('reads every shape of id and never returns a method', function () {
            const { getIdString } = loadWWebJS({});
            const key = new MsgKey(true, CHAT, 'AAA');
            const wid = { $1: () => 'masked', toString: () => CHAT };
            expect(getIdString(key)).to.equal(`true_${CHAT}_AAA`);
            expect(getIdString({ ...key })).to.equal(`true_${CHAT}_AAA`);
            expect(getIdString(wid)).to.equal(CHAT);
            expect(getIdString({ _serialized: CHAT })).to.equal(CHAT);
            expect(getIdString(CHAT)).to.equal(CHAT);
            for (const none of [null, undefined, '', {}]) {
                expect(getIdString(none)).to.equal(undefined);
            }
        });
    });
});
