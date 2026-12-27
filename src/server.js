// Twilio Voice webhook server (zero dependencies).
// Trial-safe: inbound calls to the trial number only; no outbound, no number purchase.
// Env: PORT, PUBLIC_HOST (for ConversationRelay wss URL, optional)
const http = require('http');
const { newState, respondSmart } = require('./npc');

const sessions = new Map(); // CallSid -> state (swap for Redis/DB in prod)
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Emotion -> Twilio <Say> voice/prosody hints (Polly neural voice).
const VOICE = { calm: 'Polly.Arlet-Neural', urgent: 'Polly.Arlet-Neural', wistful: 'Polly.Arlet-Neural', warm: 'Polly.Arlet-Neural', surprised: 'Polly.Arlet-Neural', awe: 'Polly.Arlet-Neural' };

function twimlGather(reply, emotion) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Gather input="speech" action="/turn" method="POST" speechTimeout="auto" language="id-ID" hints="lentera,dermaga,jembatan,tebing,terang,padamkan">
    <Say voice="${VOICE[emotion] || VOICE.calm}" language="id-ID">${esc(reply)}</Say>
  </Gather>
  <Redirect method="POST">/turn?silence=1</Redirect>
</Response>`;
}

function twimlConversationRelay(host) {
  // Preferred path when PUBLIC_HOST is set: streaming STT/TTS + barge-in.
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Connect>
    <ConversationRelay url="wss://${esc(host)}/relay" welcomeGreeting="Halo? Kamu bisa mendengarku? Tujuh tahun aku bicara pada ombak. Siapa namamu, penelpon?" language="id-ID" ttsProvider="ElevenLabs" interruptible="true" />
  </Connect>
</Response>`;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  let body = '';
  req.on('data', c => body += c);
  req.on('end', async () => {
    const params = new URLSearchParams(body);
    if (url.pathname === '/health') { res.end('ok'); return; }
    if (url.pathname === '/voice') { // Twilio inbound webhook
      const sid = params.get('CallSid') || 'demo';
      sessions.set(sid, newState(params.get('From')));
      res.writeHead(200, { 'content-type': 'text/xml' });
      res.end(process.env.PUBLIC_HOST ? twimlConversationRelay(process.env.PUBLIC_HOST)
        : twimlGather('Halo? Kamu bisa mendengarku? Tujuh tahun aku bicara pada ombak. Siapa namamu, penelpon?', 'surprised'));
      return;
    }
    if (url.pathname === '/turn') {
      const sid = params.get('CallSid') || 'demo';
      const state = sessions.get(sid) || newState(params.get('From'));
      sessions.set(sid, state);
      const heard = url.searchParams.get('silence') ? '' : (params.get('SpeechResult') || '');
      const { reply, emotion } = await respondSmart(state, heard || 'halo');
      res.writeHead(200, { 'content-type': 'text/xml' });
      res.end(state.stage === 'ending' && state.turns > 4
        ? `<?xml version="1.0" encoding="UTF-8"?><Response><Say voice="${VOICE[emotion]}" language="id-ID">${esc(reply)}</Say><Hangup/></Response>`
        : twimlGather(reply, emotion));
      return;
    }
    if (url.pathname === '/demo') { // text demo for judges without a phone
      const sid = url.searchParams.get('sid') || 'demo';
      const state = sessions.get(sid) || newState(sid);
      sessions.set(sid, state);
      const out = await respondSmart(state, url.searchParams.get('say') || 'halo');
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ...out, trust: state.trust, inventory: state.inventory, ending: state.ending }));
      return;
    }
    res.writeHead(404); res.end('not found');
  });
});

if (require.main === module) server.listen(process.env.PORT || 3000, () => console.log('Nara listening on', process.env.PORT || 3000));
module.exports = { server, twimlGather, twimlConversationRelay };
