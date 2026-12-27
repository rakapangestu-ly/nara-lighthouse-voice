// Nara — voice-first NPC engine. Deterministic story brain (works offline,
// no API key), with an optional LLM adapter hook for free-form turns.
const crypto = require('crypto');

const QUEST = {
  stages: ['arrival', 'lantern', 'tide', 'choice', 'ending'],
};

function newState(callerId) {
  return {
    callerHash: crypto.createHash('sha256').update(String(callerId || 'anon')).digest('hex').slice(0, 12),
    stage: 'arrival', trust: 0, inventory: [], flags: {}, turns: 0, ending: null,
  };
}

const has = (s, item) => s.inventory.includes(item);
const give = (s, item) => { if (!has(s, item)) s.inventory.push(item); };

// Returns { reply, emotion, stage } — emotion drives TTS voice settings.
function respond(state, rawText) {
  const text = String(rawText || '').toLowerCase();
  state.turns++;
  const say = (reply, emotion = 'calm') => ({ reply, emotion, stage: state.stage });

  if (state.stage === 'arrival') {
    if (/siapa|who|nama|name/.test(text)) { state.trust++; return say("Namaku Nara. Penjaga mercusuar terakhir di Teluk Senja. Dan kamu... suara pertama yang kudengar dalam tujuh tahun.", 'wistful'); }
    if (/tolong|help|bantu/.test(text)) { state.stage = 'lantern'; return say("Baik. Dengarkan baik-baik: lentera mercusuar padam, dan kapal terakhir malam ini buta arah. Aku butuh matamu. Naik ke ruang lentera, atau periksa dermaga dulu?", 'urgent'); }
    return say("Halo? ...Kamu bisa mendengarku? Tujuh tahun aku bicara pada ombak. Siapa namamu, penelpon?", 'surprised');
  }
  if (state.stage === 'lantern') {
    if (/lentera|lantern|naik|atas/.test(text)) { give(state, 'kunci tembaga'); state.stage = 'tide'; return say("Kamu menemukan kunci tembaga di bawah keset. Bagus. Tapi sumbu lenteranya basah — perlu minyak dari gudang dermaga. Air pasang naik dalam sepuluh menit. Lari, atau tunggu air surut?", 'urgent'); }
    if (/dermaga|dock|gudang/.test(text)) { give(state, 'botol minyak'); state.stage = 'tide'; return say("Botol minyak, masih penuh. Kamu lebih berani dari penjaga sebelumnya. Sekarang dengar: pasang naik. Lewat jembatan batu yang licin, atau memutar lewat tebing?", 'warm'); }
    return say("Pilih, penelpon: ruang lentera di atas, atau dermaga di bawah. Kapal itu tidak menunggu.", 'urgent');
  }
  if (state.stage === 'tide') {
    if (/jembatan|bridge|licin|cepat/.test(text)) { state.flags.brave = true; state.trust += 2; state.stage = 'choice'; return say("Kamu menyeberang! Basah kuyup, tapi sampai. Lentera menyala... tunggu. Cahayanya menunjukkan sesuatu di air. Itu bukan kapal. Itu... kota yang tenggelam. Dan loncengnya berbunyi memanggil namamu. Nyalakan lentera lebih terang, atau padamkan sebelum ia melihat kita?", 'awe'); }
    if (/tebing|cliff|memutar|aman/.test(text)) { state.flags.careful = true; state.trust++; state.stage = 'choice'; return say("Jalan tebing aman, tapi lambat. Lentera menyala tepat saat kapal membunyikan klakson. Di bawah cahaya, aku melihat kota tenggelam di dasar teluk. Loncengnya berbunyi. Terangkan lentera, atau padamkan?", 'awe'); }
    return say("Air sudah setinggi lutut. Jembatan batu, atau tebing? Putuskan sekarang!", 'urgent');
  }
  if (state.stage === 'choice') {
    state.stage = 'ending';
    if (/terang|bright|nyalakan|lihat/.test(text)) {
      state.ending = state.flags.brave ? 'keeper' : 'witness';
      return say(state.flags.brave
        ? "Cahaya penuh. Kota itu... mengangkat kepalanya. Dan ia mengenalimu, penjaga baru. Mercusuar ini sekarang milikmu. Telepon aku lagi besok malam — kita jaga bersama. [Ending: Penjaga Baru]"
        : "Kota tenggelam itu terlihat jelas, lalu perlahan tidur lagi. Kapal selamat. Kamu saksi satu-satunya. Simpan rahasia ini, ya? [Ending: Saksi]", 'awe');
    }
    state.ending = 'dark';
    return say("Gelap. Lonceng berhenti. Kapal berputar menjauh, selamat dengan caranya sendiri. Kadang tidak melihat adalah keberanian. Terima kasih, penelpon. [Ending: Gelap yang Aman]", 'wistful');
  }
  return say("Mercusuar sudah tenang malam ini. Telepon lagi kapan pun — aku mengingat suaramu.", 'warm');
}

// Optional LLM adapter: set LLM_API_KEY to enable free-form replies that
// still respect stage/inventory. Falls back to deterministic brain on error.
async function respondSmart(state, text) {
  if (!process.env.LLM_API_KEY) return respond(state, text);
  try {
    const r = await fetch(process.env.LLM_API_URL || 'https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.LLM_API_KEY}` },
      body: JSON.stringify({
        model: process.env.LLM_MODEL || 'gpt-4o-mini', max_tokens: 120,
        messages: [
          { role: 'system', content: `You are Nara, lighthouse keeper NPC in a voice game. Stage=${state.stage} trust=${state.trust} inventory=${state.inventory.join(',')}. Reply in caller's language, max 2 short spoken sentences, end with a clear choice when stage requires one. Never break character.` },
          { role: 'user', content: String(text || '') },
        ],
      }),
    });
    if (!r.ok) throw new Error(r.status);
    const j = await r.json();
    // Advance story state deterministically, speak LLM line.
    const base = respond(state, text);
    return { ...base, reply: j.choices[0].message.content.trim() };
  } catch { return respond(state, text); }
}

module.exports = { newState, respond, respondSmart, QUEST };
