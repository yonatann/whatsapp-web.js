const { expect } = require('chai');
const { loadWWebJS, MsgKey, makeMsg, makeMsgCollection } = require('./wa-page');

// resolveMsgModelById asked WhatsApp's database with a MsgKey object. The database takes strings
// only, so every message that was not in memory was reported as not found.

const PHONE = '100@c.us';
const LID = '900@lid';
const swapAddress = {
    WAWebLidMigrationUtils: {
        getAlternateMsgKey: (k) =>
            new MsgKey(k.fromMe, k.remote === PHONE ? LID : PHONE, k.id),
    },
};

describe('resolveMsgModelById', function () {
    afterEach(function () {
        delete global.window;
    });

    it('finds a message that is only in the database', async function () {
        const old = makeMsg(new MsgKey(false, PHONE, 'OLD'), 'old');
        const WWebJS = loadWWebJS({
            Msg: makeMsgCollection({ stored: [old] }),
        });
        expect(await WWebJS.resolveMsgModelById(`false_${PHONE}_OLD`)).to.equal(
            old,
        );
    });

    it('finds a stored message under the other address', async function () {
        const old = makeMsg(new MsgKey(false, LID, 'OLD'), 'old');
        const WWebJS = loadWWebJS(
            { Msg: makeMsgCollection({ stored: [old] }) },
            swapAddress,
        );
        expect(await WWebJS.resolveMsgModelById(`false_${PHONE}_OLD`)).to.equal(
            old,
        );
    });

    it('ignores an empty placeholder and still tries the other address', async function () {
        const old = makeMsg(new MsgKey(false, LID, 'OLD'), 'old');
        const Msg = makeMsgCollection({ stored: [old] });
        const query = Msg.getMessagesById;
        Msg.getMessagesById = async (keys) => {
            const { messages } = await query(keys);
            return { messages: messages.length ? messages : [{}] };
        };
        const WWebJS = loadWWebJS({ Msg }, swapAddress);
        expect(await WWebJS.resolveMsgModelById(`false_${PHONE}_OLD`)).to.equal(
            old,
        );
        expect(
            await WWebJS.resolveMsgModelById(`false_${PHONE}_NONE`),
        ).to.equal(null);
    });

    it('still works when WhatsApp cannot give another address', async function () {
        const old = makeMsg(new MsgKey(false, PHONE, 'OLD'), 'old');
        const WWebJS = loadWWebJS(
            { Msg: makeMsgCollection({ stored: [old] }) },
            {
                WAWebLidMigrationUtils: {
                    getAlternateMsgKey: () => {
                        throw new Error('device wid');
                    },
                },
            },
        );
        expect(await WWebJS.resolveMsgModelById(`false_${PHONE}_OLD`)).to.equal(
            old,
        );
    });

    it('does not touch the database for a loaded message', async function () {
        const live = makeMsg(new MsgKey(true, PHONE, 'NEW'), 'new');
        const Msg = makeMsgCollection({ loaded: [live] });
        const WWebJS = loadWWebJS({ Msg });
        expect(await WWebJS.resolveMsgModelById(`true_${PHONE}_NEW`)).to.equal(
            live,
        );
        expect(Msg.queried).to.deep.equal([]);
    });

    it('returns null for an unknown message', async function () {
        const WWebJS = loadWWebJS({ Msg: makeMsgCollection({}) }, swapAddress);
        expect(
            await WWebJS.resolveMsgModelById(`false_${PHONE}_NONE`),
        ).to.equal(null);
        expect(await WWebJS.resolveMsgModelById(null)).to.equal(null);
    });
});
