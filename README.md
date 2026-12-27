# Nara — Penjaga Mercusuar (Twilio Voice AI, Track 2 Voice-First NPC)

**Concept:** A phone-call mystery game. You call a lighthouse that has been
dark for seven years. Nara, its keeper, can hear you but cannot see — you
become her eyes. Every spoken choice (lantern room vs dock, bridge vs cliff,
brighten vs darken) changes trust, inventory, and one of three endings.
She remembers your voice across calls (hashed caller ID, no raw numbers stored).

Why it fits Voice-First NPC judging: the NPC *is* the interface — no screen,
no buttons; barge-in, emotion-tagged TTS, persistent memory, branching state,
and a story that only works because the player is a disembodied voice.

## Architecture
```
Caller ──PSTN──> Twilio number ──webhook──> POST /voice ──> TwiML
                     │                          │
                     │              PUBLIC_HOST set? ──> ConversationRelay (wss, streaming, barge-in)
                     │                          └──────> <Gather speech> + <Say> fallback (trial-safe)
                     └── POST /turn (SpeechResult) ──> src/npc.js story brain
                                                          ├─ deterministic engine (offline, default)
                                                          └─ optional LLM adapter (LLM_API_KEY)
GET /demo?sid=x&say=halo  → JSON text demo for judges without a phone
```

## Run
```bash
node src/server.js            # PORT=3000
node test/npc.test.js         # tests
curl 'localhost:3000/demo?sid=judge&say=siapa%20kamu'
```
Expose via a tunnel, set the Twilio trial number's Voice webhook to
`https://<host>/voice` (POST). Set `PUBLIC_HOST=<host>` to switch the
greeting to ConversationRelay streaming.

## Trial limits (verified account state, 23 Dec 2026)
- Trial balance $15.50; **no upgrade, no card, no number purchase** in this build.
- Trial numbers: inbound works; outbound only to verified numbers; trial
  preamble message plays on calls; cannot buy additional numbers.
- Indonesian (+62) inbound to a US trial number = international call for the
  caller; judges demo via `/demo` + recorded call in the Devpost video.
- $25 promo code: request before 22 Jan 2027 (fulfillment paused 23 Dec–4 Jan).
  Redeeming may require upgrade/KYC — report before doing it, do not assume.
- ConversationRelay/ElevenLabs TTS may need account features beyond trial;
  `<Gather>`+Polly fallback is the guaranteed path. Verify in console before demo day.

## Demo script (2.5 min video)
1. 0:00 Phone rings, Nara: "Tujuh tahun aku bicara pada ombak…" (hook)
2. 0:20 Caller asks who she is → trust +1 shown in overlay state panel.
3. 0:45 Choice: lantern room → brass key in inventory.
4. 1:15 Tide choice: bridge (brave) → sunken city reveal, bell tolls.
5. 1:50 Final choice brighten → "Penjaga Baru" ending; call again, she
   remembers the caller (memory proof).
6. 2:15 Architecture slide: Twilio Voice + ConversationRelay/Gather,
   deterministic brain + LLM adapter, hashed caller memory. CTA: call the number.

## Next
- [ ] Tunnel + set trial number webhook, real call test (Raka tap: console only)
- [ ] Request $25 promo code early Jan; report if upgrade required
- [ ] Record demo call, Devpost writeup, submit before 26 Jan 2027 08:00 WIB
