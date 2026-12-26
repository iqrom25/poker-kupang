// Satu ruang permainan: kursi, bot, batas waktu. Tanpa DOM dan tanpa timer sendiri: pemanggil memberi waktu `now`.
// Dipakai di server (api/room.js) untuk main bersama, dan di browser untuk main lawan bot.
import * as E from './engine.js';
import { chooseMove, chooseGift } from './bot.js';
import { cleanAvatar, LOCAL } from './avatar.js';

const BOTS = ['Om Nus', 'Mama Lin', 'Kaka Ento', 'Usi Deli', 'Bung Rio', 'Tante Meri'];
export const AWAY_MS = 30000;
export const STUCK_MS = 1800; // jeda sebelum auto skip, supaya pemain sempat membaca alasannya
export const ASK_MS = 10000, SHOWN_MS = 5000; // waktu memutuskan kocok ulang, dan lama kartu peminta ditunjukkan
export const cleanName = n => String(n ?? '').replace(/\p{C}/gu, '').trim().slice(0, 14) || 'Tamu';

// Obrolan: pesan { i nomor, s kursi, n nama, t teks } atau { ..., e nomor emot }. Yang disimpan hanya yang terbaru.
export const EMOTES = ['😂', '😭', '😡', '😱', '😎', '😴', '🤔', '😏', '👍', '👏', '🙏', '🔥'];
const KEEP = 40, TEXT = 120, BURST = 5, BURST_MS = 6000;
const social = room => { room.chat ??= []; room.cid ??= 0; room.said ??= [[], [], [], []]; room.from ??= [0, 0, 0, 0]; return room; };
function say(room, seat, m, now) {
  social(room); const e = Number.isInteger(m.e) && EMOTES[m.e] ? m.e : undefined;
  const t = e === undefined && [...String(m.t ?? '').replace(/[\p{Cc}\u202A-\u202E\u2066-\u2069]/gu, ' ').trim()].slice(0, TEXT).join('');
  if (e === undefined && !t) return { err: 'Pesannya kosong.' };
  const recent = room.said[seat].filter(x => now - x < BURST_MS); if (recent.length >= BURST) return { err: 'Pelan-pelan, tunggu sebentar.' };
  room.said[seat] = [...recent, now]; room.chat = [...room.chat, { i: ++room.cid, s: seat, n: room.S.seats[seat].name, ...(e === undefined ? { t } : { e }) }].slice(-KEEP);
  room.v++; return { ok: true };
}
// Obrolan suara: voice[kursi] = { id, mic, bad }, bad = kursi yang tidak bisa ia sambungi langsung. sig = pesan perkenalan WebRTC antar dua pemain, dibuang sesudah SIG_MS.
const SIG_MS = 20000, SIG_KEEP = 24, SIG_LEN = 11000, okId = x => typeof x === 'string' && /^[\w-]{4,40}$/.test(x);
const trim = (room, now) => { if (room.sig?.length) room.sig = room.sig.filter(g => now - g.at < SIG_MS).slice(-SIG_KEEP); };
function voice(room, seat, m, now) {
  room.voice ??= [null, null, null, null]; room.sig ??= []; trim(room, now);
  if (m.a === 'voice') room.voice[seat] = okId(m.id) ? { id: m.id, mic: !!m.mic, bad: [0, 1, 2, 3].filter(i => i !== seat && Array.isArray(m.bad) && m.bad.includes(i)) } : null;
  else {
    const { to, d } = m; if (!room.voice[seat] || room.voice[seat].id !== m.id || !Number.isInteger(to) || to === seat || !room.voice[to] || room.voice[to].id !== m.pid) return { ok: true }; // lawan bicara sudah pergi
    if (!['offer', 'answer'].includes(d?.k) || !Number.isInteger(d.n) || typeof d.sdp !== 'string' || d.sdp.length > SIG_LEN) return { err: 'Sambungan suara tidak valid.' };
    room.sid = (room.sid || 0) + 1; room.sig = [...room.sig.filter(g => g.from !== seat || g.to !== to), { i: room.sid, at: now, from: seat, to, id: m.id, pid: m.pid, d: { k: d.k, n: d.n, sdp: d.sdp } }];
  }
  room.v++; return { ok: true };
}

export function createRoom({ cfg, name, av, token = null, code = null, now }) {
  const bots = [...BOTS].sort(() => Math.random() - .5).slice(0, 3);
  const looks = LOCAL.filter(a => String(a) !== String(cleanAvatar(av))); // bot tidak kembar dengan pembuat ruang
  const S = E.newMatch(cfg, [{ name: cleanName(name), av: cleanAvatar(av), bot: false }, ...bots.map((n, i) => ({ name: n, botName: n, av: looks[i], botAv: looks[i], bot: true }))]);
  S.seats[0].botAv = LOCAL[3];
  S.seats[0].botName = BOTS.find(n => !bots.includes(n));
  return { S, code, tokens: [token, null, null, null], seen: [now, 0, 0, 0], owner: 0, due: null, limit: false, v: 1 };
}
const isAuto = s => s.bot || s.away;
const humans = S => S.seats.filter(s => !isAuto(s)).length;
// Pemilik ruang tetap sampai ia keluar. Selama ia terputus, pemain lain yang hadir memegang kendali sementara.
export const hostSeat = room => { const { seats } = room.S, o = room.owner ?? 0; if (!isAuto(seats[o])) return o; const i = seats.findIndex(s => !isAuto(s)); return i < 0 ? o : i; };
export const empty = room => room.S.seats.every(s => s.bot); // tidak ada manusia lagi: ruang dihapus

// Kapan langkah otomatis berikutnya, dan apakah itu batas waktu pemain (limit) atau giliran bot.
function schedule(room, now) {
  const { S } = room, auto = isAuto(S.seats[S.turn]), limit = room.code && humans(S) > 1 && S.cfg.timer * 1000;
  let ms = null; room.limit = false;
  if (S.phase === 'ask' || S.phase === 'shown') { // batas akhirnya tetap walau ada pemain yang menjawab, datang, atau pergi
    S.until ??= now + (S.phase === 'ask' ? ASK_MS : SHOWN_MS); ms = Math.max(1, S.until - now);
    if (S.phase === 'ask' && S.ask.some(s => isAuto(S.seats[s]))) ms = Math.min(ms, 2200);
  } else if (S.phase === 'discard') ms = 3200;
  else if (S.phase === 'gift' && (auto || E.giftOptions(S.hands[S.turn]).length === 1)) ms = 2600;
  else if (S.phase === 'play' && auto) ms = 950 + Math.random() * 700 + (S.pile ? 0 : 500);
  else if (S.phase === 'play' && S.pile && S.cfg.autoSkip && !E.legalPlays(turnInfo(S), S.hands[S.turn]).length) ms = STUCK_MS; // tidak ada kartu yang bisa melawan: skip sendiri
  else if ((S.phase === 'play' || S.phase === 'gift') && limit) { ms = limit; room.limit = true; }
  room.due = ms && now + Math.round(ms);
  trim(room, now); room.v++;
}
export const turnInfo = S => ({ cfg: S.cfg, pile: S.pile, round: S.round, opening: S.opening, counts: S.hands.map(h => h.length), me: S.turn, passed: S.passed, order: S.order, gone: S.gone });
function autoStep({ S, limit }) {
  if (S.phase === 'ask') { const bot = S.ask.find(s => isAuto(S.seats[s])); return bot === undefined ? S.ask.forEach(s => E.answerRedeal(S, s, false)) : E.answerRedeal(S, bot, true); }
  if (S.phase === 'shown') return E.finishShown(S);
  if (S.phase === 'discard') return E.finishDiscard(S);
  if (S.phase === 'gift') return E.giveGift(S, S.turn, chooseGift(S.hands[S.turn], S.cfg));
  if (limit) { // pemain kehabisan waktu: skip. Pembuka tidak bisa skip, jadi kartu satuan terkecilnya yang turun
    if (S.pile) return E.pass(S, S.turn);
    const low = E.legalPlays(turnInfo(S), S.hands[S.turn]).filter(c => c.length === 1).sort((a, b) => E.rank(a[0]) - E.rank(b[0]))[0];
    if (low) return E.play(S, S.turn, low);
  }
  const m = chooseMove(turnInfo(S), S.hands[S.turn], S.seats[S.turn].bot ? S.cfg.bot : 'medium'); // yang terputus dimainkan bot medium
  return m ? E.play(S, S.turn, m) : E.pass(S, S.turn);
}

// Menjalankan paling banyak satu langkah otomatis yang sudah jatuh tempo. true bila ada perubahan.
export function tick(room, now) {
  let changed = false;
  if (room.code) room.S.seats.forEach((s, i) => { if (!s.bot && !s.away && now - room.seen[i] > AWAY_MS) { s.away = true; changed = true; } });
  if (changed) schedule(room, now);
  if (room.due && now >= room.due) { autoStep(room); schedule(room, now); changed = true; }
  return changed;
}
export function touch(room, seat, now) { // pemain masih ada; true bila perlu disimpan
  const s = room.S.seats[seat];
  if (s.away) { s.away = false; room.seen[seat] = now; schedule(room, now); return true; }
  if (now - room.seen[seat] > AWAY_MS / 3) { room.seen[seat] = now; return true; }
  return false;
}
export function act(room, seat, m, now) {
  if (m?.a === 'avatar') { room.S.seats[seat].av = cleanAvatar(m.av); room.v++; return { ok: true }; } // tanpa menyentuh batas waktu
  if (m?.a === 'say') return say(room, seat, m, now);
  if (m?.a === 'voice' || m?.a === 'sig') return voice(room, seat, m, now);
  const { S } = room, host = seat === hostSeat(room); let r = { ok: true };
  if (m?.a === 'play') r = E.play(S, seat, m.c);
  else if (m?.a === 'pass') r = E.pass(S, seat);
  else if (m?.a === 'redeal') r = E.answerRedeal(S, seat, m.yes === true);
  else if (m?.a === 'gift') r = E.giveGift(S, seat, m.c);
  else if (m?.a === 'cfg' && host && S.phase === 'lobby') S.cfg = E.cleanCfg(m.cfg);
  else if (m?.a === 'next' && host && (S.phase === 'lobby' || S.phase === 'end')) E.deal(S);
  else if (m?.a === 'again' && host && S.phase === 'over') { room.S = E.newMatch(S.cfg, S.seats); E.deal(room.S); }
  else if (m?.a === 'reset' && host && S.phase !== 'lobby') room.S = E.newMatch(S.cfg, S.seats); // kembali ke lobby, semua pemain tetap di kursinya
  else r = { err: 'Tidak bisa sekarang.' };
  if (r.ok) schedule(room, now);
  return r;
}
export function join(room, name, token, now, av) { // menempati kursi bot, boleh juga di tengah permainan
  const i = room.S.seats.findIndex(s => s.bot);
  if (i < 0) return -1;
  room.S.seats[i] = { name: cleanName(name), av: cleanAvatar(av), botName: room.S.seats[i].botName, botAv: room.S.seats[i].botAv, bot: false }; room.tokens[i] = token; room.seen[i] = now;
  social(room).from[i] = room.cid; room.said[i] = []; // obrolan sebelum ia datang tidak ikut terkirim
  schedule(room, now);
  return i;
}
export function leave(room, seat, now) {
  const s = room.S.seats[seat];
  room.S.seats[seat] = { name: s.botName, botName: s.botName, av: s.botAv, botAv: s.botAv, bot: true }; room.tokens[seat] = null; if (room.voice) room.voice[seat] = null;
  if (seat === (room.owner ?? 0)) { const next = f => [1, 2, 3].map(k => (seat + k) % 4).find(i => f(room.S.seats[i])); room.owner = next(s => !isAuto(s)) ?? next(s => !s.bot) ?? seat; }
  schedule(room, now);
}
export function view(room, seat, now, heard = 0, sig = 0) { // heard dan sig: nomor pesan terakhir yang sudah diterima pemain
  const { S } = room, wait = room.due && Math.max(0, room.due - now);
  return { ...E.publicView(S), ...E.privateView(S, seat), v: room.v, code: room.code, host: hostSeat(room), wait, limit: room.limit, chat: social(room).chat.filter(m => m.i > heard && m.i > room.from[seat]),
    voice: (room.voice || []).map((x, i) => S.seats[i].away ? null : x), sig: (room.sig || []).filter(g => g.to === seat && g.i > sig && now - g.at < SIG_MS) };
}
