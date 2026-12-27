const assert = require('assert');
const { newState, respond } = require('../src/npc');
const { twimlGather, twimlConversationRelay } = require('../src/server');

// Brave path -> keeper ending
let s = newState('+628123');
assert.match(respond(s, 'siapa kamu').reply, /Nara/);
respond(s, 'aku bantu'); respond(s, 'naik ke lentera');
assert.ok(s.inventory.includes('kunci tembaga'));
respond(s, 'lewat jembatan');
let end = respond(s, 'terangkan lentera');
assert.strictEqual(s.ending, 'keeper'); assert.match(end.reply, /Penjaga Baru/);

// Dark path
s = newState('+1'); respond(s, 'halo'); respond(s, 'tolong'); respond(s, 'dermaga'); respond(s, 'tebing');
respond(s, 'padamkan'); assert.strictEqual(s.ending, 'dark');

// Caller hash: no raw number stored
assert.ok(!JSON.stringify(s).includes('+1'));

// TwiML well-formed-ish
assert.match(twimlGather('a<b', 'calm'), /a&lt;b/);
assert.match(twimlConversationRelay('x.example'), /ConversationRelay/);
console.log('all tests pass');
