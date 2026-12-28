import * as E from './engine.js';
import { chooseMove, chooseGift } from './bot.js';
import * as Room from './room.js';
const { cleanName } = Room;
import { createOnline, joinOnline, resumeOnline, normCode } from './net.js';
import { createChat } from './chat.js';
import { createVoice } from './voice.js';
import { createScene } from './scene.js';
import { PARTS, PRESETS, LOCAL, cleanAvatar, randomAvatar, avatarName } from './avatar.js';

const $ = id => document.getElementById(id);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('pk.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { v === null ? localStorage.removeItem('pk.' + k) : localStorage.setItem('pk.' + k, JSON.stringify(v)); } catch { /* tanpa simpanan */ } } };
let cfg = E.cleanCfg(store.get('cfg', {})), sortBy = store.get('sort', 'rank'), sound = store.get('sound', true);
let solo = null, link = null, v = null, sel = new Set(), focus = -1, playable = null, warnT = 0, deadline = 0, scene, lastSeq = -1;
let myAv = cleanAvatar(store.get('avatar', null));
let manual = null; // susunan kartu hasil geser sendiri; null = ikut urutan otomatis

// ---------- pengaturan ----------
// Pilihan `null` berarti mati/nyala, ditampilkan sebagai switch.
const OPTS = [
  ['arena', 'Arena', E.ARENAS, ''],
  ['law3', 'Hukum 3', null, 'Pemegang kartu 3 harus menutup dengan kartu 3, sendiri atau dalam kombinasi. Kalau punya beberapa, sebagian boleh turun lebih dulu.'],
  ['joker', 'Pakai 2 joker', null, 'Joker merah melawan ♦ dan ♥, joker hitam melawan ♣ dan ♠, hanya untuk satuan. Joker hanya kalah oleh 4 daun. 54 kartu dibagi habis: dua pemain acak mendapat 14.'],
  ['dead', 'Joker mati tangan', [[5, '−5'], [10, '−10'], [0, 'Tanpa minus']], 'Juara 4 yang masih memegang joker saat ronde selesai dikurangi poinnya. Kalau memegang dua joker, minusnya dua kali.'],
  ['clean', 'Mode 2 daun', [[false, 'Kotor'], [true, 'Bersih']], 'Bersih: 2 daun harus sewarna. Kotor: 2 daun boleh beda warna.'],
  ['penalty', 'Hukuman juara 4', null, 'Juara 4 memberi kartu terbesarnya ke juara 1 di awal ronde berikutnya. Jumlah kartu tetap seimbang.'],
  ['redeal', 'Kocok ulang', null, 'Pemain yang tidak mendapat J, Q, K, atau joker boleh minta kocok ulang sebelum ronde dimulai. Kartunya ditunjukkan ke semua pemain dulu.'],
  ['autoSkip', 'Auto skip', null, 'Langsung skip kalau tidak ada kartu yang bisa melawan. Lawan jadi lebih mudah menebak bahwa kamu tidak punya kartunya.'],
  ['hint', 'Tombol Saran', null, 'Tombol yang memilihkan kartu untukmu saat giliranmu. Berlaku untuk semua pemain di meja.'],
  ['bot', 'Level bot', [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']], 'Easy: pemula, sering salah langkah. Medium: bermain wajar. Hard: menghitung kartu yang sudah keluar, tanpa mengintip kartumu.'],
  ['end', 'Permainan berakhir', [['rounds', 'Jumlah ronde'], ['points', 'Target poin'], ['endless', 'Endless']], ''],
  ['rounds', 'Jumlah ronde', [[3, '3'], [5, '5'], [10, '10'], [20, '20']], ''],
  ['target', 'Target poin', [[5, '5'], [10, '10'], [20, '20'], [30, '30'], [50, '50']], ''],
  ['points', 'Hitung poin', [['rank', '5 · 3 · 1 · 0'], ['win', 'Juara 1 saja, 1 poin']], ''],
  ['timer', 'Batas waktu giliran', [[15, '15 dtk'], [30, '30 dtk'], [60, '60 dtk'], [0, 'Tanpa batas']], 'Hanya berlaku kalau ada lebih dari satu pemain manusia. Lewat waktu, giliran otomatis skip. Kalau sedang membuka, kartu terkecil yang turun.']
];
// Simbol gambar diwarnai seperti di kartu: ♦♥ merah, ♣♠ hitam. \uFE0E mencegah HP menggantinya dengan emoji.
const suitHtml = s => s.replace(/[♦♥]/g, '<b class="red">$&\uFE0E</b>').replace(/[♣♠]/g, '<b class="black">$&\uFE0E</b>');
const customHtml = (k, val, on) => `<label><input type="radio" id="${k}-custom" name="${k}" ${on ? 'checked' : ''}><span>Custom</span></label><input type="number" class="num" id="${k}-num" aria-label="Isi sendiri, ${E.LIMITS[k].join(' sampai ')}" inputmode="numeric" min="${E.LIMITS[k][0]}" max="${E.LIMITS[k][1]}" step="1" value="${val}" ${on ? '' : 'hidden'}>`;
const sendCfg = () => { if (v?.phase === 'lobby' && v.host === v.me) link?.send({ a: 'cfg', cfg }); };
let arenaT = 0; // arena baru dipasang setelah pilihannya diam sebentar, supaya tombolnya langsung menanggapi
const setCfg = (k, val) => { cfg = E.cleanCfg({ ...cfg, [k]: val }); clearTimeout(arenaT); if (k === 'arena') arenaT = setTimeout(() => scene.setArena(cfg.arena), 160); store.set('cfg', cfg); dep(cfg); };
function openCfg(c, edit) {
  $('opts').replaceChildren(...OPTS.map(([k, title, ch, note]) => {
    const f = document.createElement('fieldset'); f.disabled = !edit; f.id = 'opt-' + k;
    f.innerHTML = (ch ? `<legend>${title}</legend><div class="seg${k === 'arena' ? ' views' : ''}">${ch.map(([val, t], i) => `<label><input type="radio" id="${k}-${i}" name="${k}" ${c[k] === val ? 'checked' : ''}><span>${k === 'arena' ? `<img alt="" src="img/arena-${val}.webp">` : ''}${t}</span></label>`).join('')}${E.LIMITS[k] ? customHtml(k, c[k], ch.every(([val]) => val !== c[k])) : ''}</div>`
      : `<label class="switch"><span>${title}</span><input type="checkbox" role="switch" id="${k}" ${c[k] ? 'checked' : ''}></label>`) + (note ? `<p>${suitHtml(note)}</p>` : '');
    const num = f.querySelector('.num');
    f.addEventListener('change', e => {
      if (e.target === num) num.value = cfg[k]; // angka di luar rentang kembali ke nilai sah terakhir
      else if (e.target.id === k + '-custom') { num.hidden = false; num.value = cfg[k]; num.focus(); num.select(); }
      else { if (num) num.hidden = true; setCfg(k, ch ? ch[+e.target.id.split('-')[1]][0] : e.target.checked); }
      sendCfg();
    });
    num?.addEventListener('input', () => { const [lo, hi] = E.LIMITS[k], n = Math.min(hi, num.valueAsNumber); if (n >= lo) setCfg(k, Math.round(n)); });
    return f;
  }));
  dep(c); $('cfg').showModal(); $('cfg').scrollTop = 0;
}
const dep = c => { $('opt-rounds').hidden = c.end !== 'rounds'; $('opt-target').hidden = c.end !== 'points'; $('opt-points').hidden = c.end === 'endless'; $('opt-dead').hidden = !c.joker || c.end === 'endless'; };
const cfgText = c => [E.ARENAS.find(a => a[0] === c.arena)?.[1], c.law3 && 'Hukum 3', c.joker && (c.dead && c.end !== 'endless' ? `Joker (mati −${c.dead})` : 'Joker'), c.clean ? 'Bersih' : 'Kotor', c.penalty && 'Hukuman', c.redeal && 'Kocok ulang', 'Bot ' + c.bot, c.end !== 'endless' && (c.points === 'win' ? 'Poin juara 1' : 'Poin 5-3-1-0'), c.end === 'rounds' ? c.rounds + ' ronde' : c.end === 'points' ? 'Sampai ' + c.target + ' poin' : 'Endless'].filter(Boolean).join(' · ');
$('rules').innerHTML = suitHtml(`<h3>Tujuan</h3><p>Empat pemain berlomba menghabiskan kartu untuk menjadi juara 1 sampai 4.</p>
<h3>Jalannya permainan</h3><ul><li>Di ronde pertama semua kartu 3 dibuang, lalu pemegang 4♣ membuka. 4♣ boleh keluar sendiri atau dalam kombinasi, misalnya 44 atau 456.</li><li>Kalau setelah kartu dibagi kamu tidak punya J, Q, K, atau joker, kamu boleh minta kocok ulang dalam 10 detik. Kartumu ditunjukkan ke semua pemain, lalu semua kartu dikocok dan dibagi lagi. Bisa dimatikan di Pengaturan.</li><li>Giliran berjalan searah jarum jam. Lawan kartu di meja dengan kartu yang lebih besar dan bergambar sama, atau skip.</li><li>Kalau tidak punya kartu yang bisa melawan, tekan Skip. Bisa dibuat otomatis lewat Auto skip di Pengaturan.</li><li>Pemain yang skip menunggu sampai meja bersih.</li><li>Kalau tidak ada yang melawan, pemilik kartu terakhir bebas membuka lagi. Kalau kartunya sudah habis, pemain di sebelahnya yang membuka.</li><li>Ronde selanjutnya dibuka juara 1 dengan kartu apa saja.</li></ul>
<h3>Urutan kartu</h3><p>3 sampai K, lalu A, 2, dan Joker. Joker merah melawan ♦ dan ♥, joker hitam melawan ♣ dan ♠. Joker boleh membuka, kecuali di putaran pertama ronde. Kalau main pakai poin, juara 4 yang masih memegang joker saat ronde selesai kena minus. Besarnya bisa diatur, awalnya 5 poin per joker. Joker hanya bisa dilawan dengan 4 daun, dan 4 daun itu hanya bisa dilawan 4 daun yang lebih besar. Kalau Hukum 3 nyala, 4 daun 3 hanya bisa melawan joker saat kartumu tersisa empat kartu 3 itu.</p>
<h3>Kombinasi</h3><ul><li>2 daun: dua kartu senilai</li><li>3 daun: tiga kartu senilai</li><li>Seri: minimal tiga kartu berurutan segambar, paling tinggi K</li><li>4 daun: empat kartu senilai</li></ul><p>Kombinasi dilawan kombinasi sejenis yang lebih besar dan bergambar sama. Contoh: 5♣5♦ dilawan 8♣8♦. Seri dilawan seri dengan jumlah kartu yang sama.</p>
<h3>Kendali</h3><p>Ketuk kartu untuk memilih. Geser kartu untuk menyusunnya sesukamu, lalu tekan tombol Urut kalau ingin rapi otomatis lagi. Di keyboard: panah untuk pindah, Shift + panah untuk menggeser kartu, spasi untuk memilih, Enter untuk main, S untuk skip.</p>`);

// ---------- avatar ----------
const photo = av => scene.portraits([cleanAvatar(av)])[0];
const img = av => { const i = new Image(); i.alt = ''; i.src = photo(av); return i; };
$('presets').innerHTML = `<div class="grid">${PRESETS.map(([name], i) => `<button class="face" id="pre-${i}"><img alt=""><span>${name}</span></button>`).join('')}</div>`;
$('parts').innerHTML = PARTS.map(([title, opts], p) => { const color = Array.isArray(opts[0]); return `<fieldset><legend>${title}</legend><div class="seg ${color ? 'colors' : 'looks'}">${opts.map((o, i) => `<label><input type="radio" name="part${p}" id="part-${p}-${i}" aria-label="${color ? o[0] : o}">${color ? `<span title="${o[0]}" style="background:#${o[1].toString(16).padStart(6, '0')}"></span>` : `<span title="${o}"><img alt=""></span>`}</label>`).join('')}</div></fieldset>`; }).join('');
function drawAvatar() {
  $('face').firstElementChild.src = $('avnow').src = photo(myAv); $('avname').textContent = avatarName(myAv);
  PRESETS.forEach(([, a], i) => $(`pre-${i}`).setAttribute('aria-pressed', String(a) === String(myAv)));
  myAv.forEach((n, p) => $(`part-${p}-${n}`).checked = true);
  if ($('avatar').open) drawLooks();
}
// Pratinjau tiap pilihan kepala, wajah, dan pakaian, dipasang di avatar sekarang. Dicicil per frame supaya tidak tersendat.
let looksJob = 0;
function drawLooks() {
  const job = ++looksJob, todo = [[3, 'head'], [4, 'face'], [5, 'body']].flatMap(([p, view]) => PARTS[p][1].map((_, i) => ({ p, i, view, av: myAv.map((n, k) => k === p ? i : n) })));
  const step = () => { if (job !== looksJob || !$('avatar').open) return; for (const t of todo.splice(0, 3)) $(`part-${t.p}-${t.i}`).nextElementSibling.firstChild.src = scene.portraits([t.av], t.view)[0]; if (todo.length) requestAnimationFrame(step); };
  step();
}
function setAvatar(a) { myAv = cleanAvatar(a); store.set('avatar', myAv); drawAvatar(); }
function openAvatar() {
  scene.portraits(PRESETS.map(p => p[1])).forEach((url, i) => $(`pre-${i}`).firstElementChild.src = url);
  $('avatar').showModal(); drawAvatar(); $('avatar').scrollTop = 0;
}
PRESETS.forEach(([, a], i) => $(`pre-${i}`).onclick = () => setAvatar(a));
$('parts').addEventListener('change', e => { const [, p, i] = e.target.id.split('-').map(Number), a = [...myAv]; a[p] = i; setAvatar(a); });
$('avrand').onclick = () => setAvatar(randomAvatar()); $('face').onclick = $('lobbyface').onclick = openAvatar;
$('avatar').addEventListener('close', () => link?.send({ a: 'avatar', av: myAv }));

// ---------- suara ----------
let ac;
function sfx(kind) {
  if (!sound) return; try { ac ??= new AudioContext(); if (ac.state === 'suspended') ac.resume(); } catch { return; }
  const t = ac.currentTime, g = ac.createGain(); g.connect(ac.destination);
  if (kind === 'card') { const b = ac.createBuffer(1, 2600, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3; const s = ac.createBufferSource(), f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1700; s.buffer = b; g.gain.value = .5; s.connect(f).connect(g); s.start(t); return; }
  ({ turn: [587, 880], win: [523, 659, 784, 1047], skip: [240], chat: [988], tick: [1320] })[kind].forEach((f, i) => { const o = ac.createOscillator(), h = ac.createGain(), a = t + i * .11; o.type = 'triangle'; o.frequency.value = f; h.gain.setValueAtTime(0, a); h.gain.linearRampToValueAtTime(.13, a + .01); h.gain.exponentialRampToValueAtTime(.001, a + .4); o.connect(h).connect(ac.destination); o.start(a); o.stop(a + .42); });
}

// ---------- layar ----------
function screen(s) {
  document.body.dataset.screen = s; $('home').hidden = s !== 'home'; $('lobby').hidden = s !== 'lobby'; $('hud').hidden = s !== 'game';
  scene.setMenu(s !== 'game'); if (s === 'home') chat.show(false);
  if (s === 'home') { const n = store.get('net', null); $('resume').hidden = !n && !store.get('save', null); $('resume').textContent = n ? `Kembali ke ruang ${n.code}` : 'Lanjutkan permainan'; }
}
const chat = createChat({ send: m => link.send(m), onNew: () => sfx('chat') }); // hanya dipakai saat main bersama
const voice = createVoice({ send: m => link ? link.send(m) : false, servers: () => link.ice(), onChange: () => drawVoice(), onNote: s => v?.seats[s] && toast(`Suara dengan ${v.seats[s].name} tidak bisa tersambung. Coba salah satu ganti jaringan.`, 5000), onQuiet: () => showMics(), onBlocked: () => showBlocked() });
function micbox(text, pick) { $('micnote').textContent = text; $('micpick').hidden = !pick; $('micbox').hidden = false; }
const showBlocked = () => micbox(navigator.brave ? 'Brave memblokir sambungan suara. Buka brave://settings/privacy, ubah "WebRTC IP handling policy" ke "Default", lalu muat ulang halaman ini. Atau buka game ini di Edge atau Chrome.' : 'Browser ini memblokir sambungan suara, jadi kamu dan temanmu tidak saling terdengar. Matikan VPN atau pemblokir WebRTC, atau buka game ini di browser lain.', false);
async function showMics() { if (voice.blocked) return; const list = await voice.devices().catch(() => []); $('micdev').replaceChildren(...list.map(d => new Option(d.name, d.id, d.now, d.now))); micbox('Suaramu belum tertangkap. Kalau kamu sudah bicara tapi garis ini diam, pilih mic lain.', true); }
$('micdev').onchange = async e => { try { await voice.setDevice(e.target.value); } catch { toast('Mic itu tidak bisa dipakai. Pilih yang lain.', 3000); } }; $('micok').onclick = () => $('micbox').hidden = true;
const MIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M6 11.5a6 6 0 0 0 12 0M12 17.5V21"/></svg>';
const micMark = i => { const m = document.createElement('i'); m.className = 'mic'; m.dataset.seat = i; m.title = 'Mic menyala'; m.innerHTML = MIC; return m; };
function drawVoice() {
  for (const [k, on, a, b] of [['audio', voice.on, 'Matikan audio', 'Nyalakan audio, dengar teman'], ['mic', voice.mic, 'Matikan mic', 'Nyalakan mic. Tahan untuk bicara sebentar']]) { $(k).setAttribute('aria-pressed', on); $(k).setAttribute('aria-label', on ? a : b); $(k).title = on ? a : b; }
  $('audio').classList.toggle('busy', voice.linking); if (!voice.on || !voice.mic && !voice.blocked) $('micbox').hidden = true; if (!voice.mic) { $('mic').classList.remove('loud'); }
}
$('audio').onclick = () => { const x = !voice.on; voice.setAudio(x); toast(x ? 'Audio menyala. Tekan mic untuk ikut bicara.' : 'Audio dan mic mati.', 2200); };
// Ketuk mic: tetap menyala. Tahan mic (atau tombol V): menyala selama ditahan.
let holding = false, holdT, held = false;
async function micOn(tip, force) {
  try { await voice.setMic(true, false, force); if (voice.mic) toast(tip, 2600); } catch (e) { toast(e.name === 'NotAllowedError' ? 'Izin mic ditolak. Buka izin mikrofon untuk situs ini di browser.' : 'Mic tidak ditemukan atau sedang dipakai aplikasi lain.', 4500); }
}
async function holdStart() { if (voice.mic || holding) return; holding = held = true; await micOn('Bicaralah, lepas kalau sudah.', true); if (!holding && voice.mic) { voice.setMic(false, true); toast('Mic siap. Tahan lagi untuk bicara.', 2200); } }
function holdEnd() { clearTimeout(holdT); if (!holding) return; holding = false; if (voice.mic) { voice.setMic(false, true); toast('Mic mati.', 1000); } }
$('mic').onpointerdown = e => { if (e.button) return; held = false; if (!voice.mic) { $('mic').setPointerCapture(e.pointerId); holdT = setTimeout(holdStart, 280); } };
$('mic').onpointerup = $('mic').onpointercancel = holdEnd; $('mic').oncontextmenu = e => e.preventDefault();
$('mic').onclick = () => {
  if (held) { held = false; return; }
  if (voice.mic) { voice.setMic(false); toast('Mic mati.', 1500); } else micOn('Mic menyala. Tombolnya berpendar kuning saat suaramu terkirim.');
};
const holdKey = e => e.key.toLowerCase() === 'v' && !e.ctrlKey && !e.metaKey && e.target.tagName !== 'INPUT' && !$('mic').hidden && !$('social').hidden;
addEventListener('keydown', e => holdKey(e) && !e.repeat && holdStart()); addEventListener('keyup', e => { if (e.key.toLowerCase() === 'v') { holdEnd(); held = false; } }); addEventListener('blur', holdEnd);
setInterval(() => { if (!voice.on) return; $('mic').classList.toggle('loud', voice.talking && !voice.blocked); if (!$('micbox').hidden) { $('miclevel').firstChild.style.transform = `scaleX(${Math.min(1, Math.max(0, 1 + Math.log10(voice.level + 1e-6) / 3))})`; if (voice.talking && !voice.blocked) $('micok').click(); } document.querySelectorAll('.mic').forEach(m => m.classList.toggle('loud', !!voice.info(+m.dataset.seat).loud)); }, 100);
function goHome(msg = '', leave = true) {
  clearTimeout(solo?.timer); voice.close(); link?.close(leave); if (link) store.set('net', null); solo = link = v = manual = null; lastSeq = -1; sel.clear(); $('shown').hidden = true; scene.clearTable(); scene.setHand([], null, sel); scene.setTurn(-1); scene.setPeople(LOCAL.slice(0, 3)); scene.setArena(cfg.arena);
  $('result').open && $('result').close(); $('homemsg').textContent = msg; screen('home');
}
// Main lawan bot: ruang yang sama seperti di server, dijalankan di browser ini.
function runSolo(room) {
  solo = { room }; const step = () => { if (!solo) return; const now = Date.now(); Room.tick(room, now); show(); };
  const show = () => { clearTimeout(solo.timer); const now = Date.now(); store.set('save', room.S.phase === 'over' ? null : room); onView(Room.view(room, 0, now)); if (solo && room.due) solo.timer = setTimeout(step, Math.max(0, room.due - now)); };
  solo.act = m => { const r = Room.act(room, 0, m, Date.now()); r.err ? warn(r.err) : show(); }; solo.show = show;
}
let toastT;
function toast(t, ms = 2600) { $('toast').textContent = t; $('toast').classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('show'), ms); }
function warn(t) { warnT = Date.now() + 2200; $('status').textContent = t; $('status').className = 'warn'; setTimeout(() => v && status(), 2250); }
const pt = n => String(n).replace('-', '−'); // poin bisa minus
const scored = () => v.cfg.end !== 'endless'; // endless dimainkan tanpa hitung poin
const names = i => i === v.me ? 'Kamu' : v.seats[i].name;
const cardsText = c => c.map(E.cardLabel).join(' ');

function onView(state) {
  const old = v; v = state; scene.setArena(v.cfg.arena || 'pantai');
  if (old?.code && old.host !== v.host && v.phase !== 'lobby') toast(v.host === v.me ? 'Sekarang kamu pemilik ruang.' : `Sekarang ${v.seats[v.host].name} pemilik ruang.`, 3500);
  if (v.phase === 'lobby') {
    if (old && old.phase !== 'lobby') { manual = null; lastSeq = -1; deadline = 0; sel.clear(); $('shown').hidden = true; if ($('result').open) $('result').close(); scene.clearTable(); scene.setHand([], null, sel); scene.setTurn(-1); } // ruang direset
    renderLobby(); talk(); return;
  }
  if (document.body.dataset.screen !== 'game') { $('cfg').open && $('cfg').close(); screen('game'); }
  const fresh = v.seq !== lastSeq; lastSeq = v.seq;
  deadline = v.ask || v.limit ? performance.now() + v.wait : 0;
  if (fresh) {
    for (const c of [...sel]) if (!v.hand.includes(c)) sel.delete(c);
    if (old?.round !== v.round || old.deals !== v.deals || ['end', 'over'].includes(old.phase) && !['end', 'over'].includes(v.phase)) { sel.clear(); focus = -1; manual = null; scene.clearTable(); if ($('result').open) $('result').close(); }
    if (v.phase === 'discard') { const t = v.threes.map((c, i) => c.length ? `${names(i)}: ${cardsText(c)}` : '').filter(Boolean).join(', '); toast('Semua kartu 3 dibuang. ' + t, 3100); }
    if (v.phase === 'gift') toast(v.me === v.gift.from ? 'Kamu juara 4: beri kartu terbesarmu ke ' + names(v.gift.to) : `${names(v.gift.from)} memberi kartu terbesar ke ${v.me === v.gift.to ? 'kamu' : names(v.gift.to)}`);
    if (old?.phase === 'gift' && v.phase === 'play' && v.giftCard !== null) toast(v.me === v.gift.to ? `Kamu menerima ${E.cardLabel(v.giftCard)}` : `Kamu memberi ${E.cardLabel(v.giftCard)}`);
    const n = v.trick.length && old && JSON.stringify(old.trick) !== JSON.stringify(v.trick); if (n) sfx('card');
    if (old && old.order.length < v.order.length && v.phase === 'play') toast(`${names(v.order.at(-1))} juara ${v.order.length}!`);
    if (v.turn === v.me && v.phase === 'play' && (old?.turn !== v.me || old?.phase !== 'play')) sfx('turn');
  }
  if (v.ask && !old?.ask) sfx('turn');
  drawShown(); render(fresh); talk();
  if (['end', 'over'].includes(v.phase)) { if (!$('result').open) setTimeout(() => v && ['end', 'over'].includes(v.phase) && showResult(), 1300); }
  else if ($('result').open) $('result').close();
}
// Kartu pemain yang minta kocok ulang, terlihat oleh semua pemain.
function drawShown() {
  const s = v.shown, box = $('shown'); if (!s) { box.hidden = true; return; } if (!box.hidden) return;
  box.querySelector('h2').textContent = `${names(s.by)} minta kocok ulang`; sfx('card');
  box.querySelector('ol').replaceChildren(...s.cards.map(c => { const li = document.createElement('li'); li.textContent = E.cardLabel(c); li.className = E.isRed(c) ? 'red' : ''; li.style.setProperty('--x', c % 8); li.style.setProperty('--y', c >> 3); return li; })); box.hidden = false;
}
const talk = () => { if (v.code) { if ($('social').hidden) { chat.show(true); $('audio').hidden = $('mic').hidden = !voice.supported; } chat.take(v.chat, v.me); voice.take(v); drawVoice(); } };
const ctx = () => ({ cfg: v.cfg, pile: v.pile, round: v.round, opening: v.opening, counts: v.counts, me: v.me });
const myTurn = () => v?.phase === 'play' && v.turn === v.me;
const myGift = () => v?.phase === 'gift' && v.turn === v.me;
function sorted() {
  if (manual) return [...manual.filter(c => v.hand.includes(c)), ...v.hand.filter(c => !manual.includes(c))];
  return [...v.hand].sort(sortBy === 'rank' ? (a, b) => E.rank(a) - E.rank(b) || a - b : (a, b) => (E.isJoker(a) ? 9 : [1, 0, 3, 2][E.suit(a)]) - (E.isJoker(b) ? 9 : [1, 0, 3, 2][E.suit(b)]) || E.rank(a) - E.rank(b));
}
function status() {
  if (Date.now() < warnT || !v) return; const s = $('status'); s.className = '';
  const p = v.pile, need = p && (p.rank === 16 ? 'Joker' : p.type === 'single' ? E.rankLabel(p.rank) + E.suitsText(p.suits) : p.type === 'run' ? `seri ${p.len} kartu ${E.suitsText(p.suits)} sampai ${E.rankLabel(p.rank)}` : `${E.describe(p)} ${E.rankLabel(p.rank)} ${E.suitsText(p.suits)}`);
  if (v.phase === 'ask') { s.textContent = v.ask ? 'Tanpa J, Q, K, joker. Kocok ulang?' : 'Ada pemain yang boleh minta kocok ulang'; if (v.ask) s.className = 'mine'; }
  else if (v.phase === 'shown') s.textContent = 'Kartu akan dikocok ulang';
  else if (v.phase === 'discard') s.textContent = `${names(v.turn)} memegang 4♣ dan membuka permainan`;
  else if (v.phase === 'gift') { s.textContent = myGift() ? 'Pilih kartu yang kamu berikan' : 'Menunggu pemberian kartu'; if (myGift()) s.className = 'mine'; }
  else if (v.phase !== 'play') s.textContent = 'Ronde selesai';
  else if (myTurn()) { s.className = 'mine'; s.textContent = !p ? v.opening && v.round === 1 ? 'Giliranmu: buka dengan 4♣' : 'Giliranmu: bebas menurunkan kartu' : playable.size ? `Giliranmu: lawan ${need}` : `Tidak ada yang bisa melawan ${need}${v.cfg.autoSkip ? ', otomatis skip' : ''}`; }
  else s.textContent = v.hand.length ? `Giliran ${names(v.turn)}${v.passed[v.me] ? ', kamu menunggu meja bersih' : ''}` : `Kamu juara ${v.order.indexOf(v.me) + 1}. Giliran ${names(v.turn)}`;
}
function render(fresh) {
  if (!v || v.phase === 'lobby') return;
  const mine = myTurn(), gift = myGift(), legal = mine ? E.legalPlays(ctx(), v.hand) : [];
  playable = mine ? new Set(legal.flat()) : gift ? new Set(E.giftOptions(v.hand)) : null;
  scene.setPeople([1, 2, 3].map(r => cleanAvatar(v.seats[(v.me + r) % 4].av)));
  const h = sorted(); if (fresh) scene.setTrick(v.trick, v.seq, v.me);
  scene.setHand(h, playable, sel, focus); scene.setCounts(v.counts, v.me); scene.setTurn(['play', 'gift'].includes(v.phase) ? (v.turn - v.me + 4) % 4 : -1);
  $('roundno').textContent = `Ronde ${v.round}${v.cfg.end === 'rounds' ? '/' + v.cfg.rounds : ''}`; $('mypts').hidden = !scored(); $('mypts').textContent = `Poinmu ${pt(v.scores[v.me])}`; $('flags').textContent = cfgText(v.cfg);
  for (let r = 1; r < 4; r++) {
    const i = (v.me + r) % 4, t = $('tag' + r), pos = v.order.indexOf(i), sm = document.createElement('small');
    sm.textContent = `${pos >= 0 ? 'Juara ' + (pos + 1) : v.counts[i] + ' kartu'}${scored() ? ` · ${pt(v.scores[i])} poin` : ''}`; t.replaceChildren(v.seats[i].name + (v.seats[i].away ? ' (pergi)' : v.seats[i].bot && v.code ? ' (bot)' : ''), ...(v.voice?.[i]?.mic ? [micMark(i)] : []), sm);
    if (v.passed[i] && pos < 0 && v.phase === 'play') { const e = document.createElement('em'); e.textContent = 'Skip'; t.append(e); }
    t.className = 'tag' + (pos >= 0 ? ' out' : v.turn === i && ['play', 'gift'].includes(v.phase) ? ' on' : '');
  }
  { const pos = v.order.indexOf(v.me), sm = document.createElement('small'); // papan nama sendiri, hanya di layar HP tegak
    sm.textContent = `${pos >= 0 ? 'Juara ' + (pos + 1) : v.hand.length + ' kartu'}${scored() ? ` · ${pt(v.scores[v.me])} poin` : ''}`; $('tag0').replaceChildren('Kamu', sm); $('tag0').className = 'tag' + (pos >= 0 ? ' out' : mine || gift ? ' on' : ''); }
  $('reset').hidden = !v.code || v.host !== v.me;
  $('sort').textContent = manual ? 'Urut: bebas' : sortBy === 'rank' ? 'Urut: nilai' : 'Urut: gambar';
  const c = [...sel], chk = mine && c.length ? E.check(ctx(), v.hand, c) : null, p = chk?.play || (c.length ? E.classify(c, v.cfg) : null);
  $('play').disabled = !(mine || gift) || !c.length; $('skip').disabled = !mine || !v.pile; $('hint').hidden = !v.cfg.hint || v.ask; $('sort').hidden = $('skip').hidden = $('play').hidden = !!v.ask; $('askyes').hidden = $('askno').hidden = !v.ask; $('hint').disabled = !mine && !gift;
  $('play').textContent = gift ? 'Berikan' : p && p.type !== 'single' ? `Mainkan ${E.TYPE_NAMES[p.type]}` : 'Mainkan';
  status();
}
let sending = false;
// Hitung mundur dalam detik. Merah dan berbunyi di 5 detik terakhir giliran sendiri.
let shownSec = null;
setInterval(() => {
  const n = v && deadline ? Math.max(0, Math.ceil((deadline - performance.now()) / 1000)) : null; if (n === shownSec) return;
  shownSec = n; const c = $('clock'); c.hidden = n === null; if (n === null) return; c.textContent = n; c.className = n <= 5 ? 'hurry' : '';
  if (n > 0 && n <= 5 && (v.ask || myTurn() || myGift())) sfx('tick');
}, 200);
async function send(m) {
  if (solo) return solo.act(m);
  if (!link || sending) return; sending = true; try { await link.send(m); } finally { sending = false; }
}
function tap(c) {
  if (!v || v.phase === 'lobby') return;
  if (myGift()) { if (!playable.has(c)) return warn('Itu bukan kartu terbesarmu.'); sel = new Set([c]); }
  else if (sel.has(c)) sel.delete(c);
  else {
    const single = v.pile?.type === 'single' && myTurn(), four = single && v.pile.rank === 16 && playable.has(c); // joker hanya kalah oleh 4 daun: sekali ketuk, keempatnya terpilih
    if (single) sel.clear();
    for (const k of four ? v.hand.filter(k => E.rank(k) === E.rank(c)) : [c]) sel.add(k);
  }
  render(false);
}
function doPlay() {
  const c = [...sel]; if (!c.length || !v) return;
  if (myGift()) { send({ a: 'gift', c: c[0] }); return; }
  if (!myTurn()) return; const r = E.check(ctx(), v.hand, c); if (r.err) return warn(r.err); send({ a: 'play', c });
}
function doSkip() { if (myTurn() && v.pile) { sel.clear(); sfx('skip'); send({ a: 'pass' }); } }
function doHint() {
  if (myGift()) { sel = new Set([chooseGift(v.hand, v.cfg)]); return render(false); }
  if (!myTurn()) return; const m = chooseMove(ctx(), v.hand); if (!m) { warn(playable.size ? 'Saran: skip dulu, simpan kartumu.' : 'Saran: skip.'); return; } sel = new Set(m); render(false);
}

function showResult() {
  const over = v.phase === 'over', d = $('result'); d.querySelector('h2').textContent = over ? 'Permainan selesai' : `Ronde ${v.round} selesai`;
  const pts = v.cfg.points === 'win' ? [1, 0, 0, 0] : [5, 3, 1, 0], fine = E.deadFine(v.cfg, v.left || []); pts[3] -= fine;
  const list = over ? [0, 1, 2, 3].sort((a, b) => v.scores[b] - v.scores[a] || v.wins[b] - v.wins[a]) : v.order;
  d.querySelector('ol').replaceChildren(...list.map((s, i) => { const li = document.createElement('li'); const add = (t, x) => { const e = document.createElement(t); e.textContent = x; li.append(e); };
    const same = over ? 1 + list.findIndex(o => v.scores[o] === v.scores[s] && v.wins[o] === v.wins[s]) : i + 1; add('b', same); add('div', names(s)); li.lastChild.prepend(img(v.seats[s].av)); if (scored()) { add('span', over ? `${v.wins[s]}x juara 1` : pts[i] < 0 ? pt(pts[i]) : `+${pts[i]}`); add('strong', `${pt(v.scores[s])} poin`); } return li; }));
  $('resnote').textContent = (v.left?.length ? `Sisa kartu ${names(v.order[3])}: ${cardsText([...v.left].sort((a, b) => a - b))}. ` : '') + (fine ? `Joker mati tangan: −${fine} poin. ` : '') + (v.host === v.me ? '' : `Menunggu ${v.seats[v.host].name} melanjutkan.`);
  $('resreset').hidden = !v.code || v.host !== v.me; $('next').hidden = v.host !== v.me; $('next').textContent = over ? 'Main lagi' : 'Ronde berikutnya'; d.className = v.code ? 'side' : ''; v.code ? d.show() : d.showModal(); document.body.classList.add('done'); if (list[0] === v.me) sfx('win');
}
function renderLobby() {
  if (document.body.dataset.screen !== 'lobby') screen('lobby');
  $('code').textContent = v.code || ''; $('cfgline').textContent = cfgText(v.cfg); const h = v.host === v.me; $('start').hidden = $('lobbycfg').hidden = !h; $('waiting').hidden = h;
  $('seats').replaceChildren(...v.seats.map((s, i) => { const li = document.createElement('li'), sp = document.createElement('span'); li.className = s.bot ? '' : 'human'; sp.textContent = s.bot ? 'Bot, bisa diganti teman' : i === v.me ? 'Kamu' : s.away ? 'Terputus' : i === v.host ? 'Pemilik ruang' : 'Siap'; li.append(img(s.av), s.name, ...(v.voice?.[i]?.mic ? [micMark(i)] : []), sp); return li; }));
}

// ---------- mulai ----------
const myName = () => { const n = cleanName($('name').value || 'Kamu'); if ($('name').value) store.set('name', n); return n; };
const hooks = { onState: v => onView(v), onLost: m => goHome(m, false), onError: warn, onNet: ok => { if (!ok) toast('Sambungan terputus, mencoba lagi…', 60000); else toast('Tersambung lagi', 1200); } };
async function online(text, f) {
  const ids = ['solo', 'create', 'join', 'resume']; for (const i of ids) $(i).disabled = true; $('homemsg').textContent = text;
  try { link = await f(); link.fast = () => voice.linking; if (v) voice.take(v); store.set('net', { code: link.code, token: link.token }); $('homemsg').textContent = ''; } catch (e) { if (e.gone) store.set('net', null); $('homemsg').textContent = window.claude ? 'Main bersama aktif sesudah game ini di-hosting di Vercel.' : e.message; if (e.gone) screen('home'); }
  for (const i of ids) $(i).disabled = false;
}
$('solo').onclick = () => { runSolo(Room.createRoom({ cfg, name: myName(), av: myAv, now: Date.now() })); solo.act({ a: 'next' }); };
$('resume').onclick = () => { const n = store.get('net', null), s = store.get('save', null); if (n) online('Menyambung…', () => resumeOnline(n.code, n.token, hooks)); else if (s) { runSolo(s); solo.show(); } };
$('create').onclick = () => online('Membuat ruang…', () => createOnline(myName(), myAv, cfg, hooks));
$('joinform').onsubmit = e => { e.preventDefault(); const code = normCode($('room').value); if (code.length !== 5) { $('homemsg').textContent = 'Kode undangan terdiri dari 5 huruf atau angka.'; return; } online('Menyambung…', () => joinOnline(code, myName(), myAv, hooks)); };
$('copy').onclick = async () => { try { await navigator.clipboard.writeText(`Ayo main Poker Kupang di Dudumain! Kode undangan: ${v.code}\n${location.origin}/kupang#${v.code}`); $('copy').textContent = 'Tersalin'; } catch { $('copy').textContent = 'Salin kode di atas secara manual'; } setTimeout(() => $('copy').textContent = 'Salin undangan', 2000); };
$('start').onclick = () => send({ a: 'next' }); $('next').onclick = () => send({ a: v.phase === 'over' ? 'again' : 'next' });
$('leave').onclick = $('resquit').onclick = () => goHome();
let quitT = 0; $('quit').onclick = () => { if (solo) return goHome(); if (Date.now() - quitT < 3000) return goHome(); quitT = Date.now(); toast('Tekan Keluar sekali lagi. Tempatmu diganti bot.'); };
let resetT = 0; $('reset').onclick = () => { if (Date.now() - resetT < 3000) { resetT = 0; return send({ a: 'reset' }); } resetT = Date.now(); toast('Tekan Reset sekali lagi. Semua kembali ke lobby dan poin mulai dari nol.', 3000); };
$('resreset').onclick = () => send({ a: 'reset' });
$('opencfg').onclick = () => openCfg(cfg, true); $('lobbycfg').onclick = () => { cfg = E.cleanCfg(v.cfg); openCfg(cfg, true); }; // pemilik baru melanjutkan pengaturan ruang, bukan pengaturannya sendiri $('openhelp').onclick = $('help2').onclick = () => $('help').showModal();
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close()); $('result').addEventListener('cancel', e => e.preventDefault()); $('result').addEventListener('close', () => document.body.classList.remove('done'));
$('askyes').onclick = () => send({ a: 'redeal', yes: true }); $('askno').onclick = () => send({ a: 'redeal', yes: false }); $('play').onclick = doPlay; $('skip').onclick = doSkip; $('hint').onclick = doHint;
$('sort').onclick = () => { if (manual) manual = null; else sortBy = sortBy === 'rank' ? 'suit' : 'rank'; store.set('sort', sortBy); render(false); };
const sndText = () => { $('snd').innerHTML = `Efek<span>: ${sound ? 'nyala' : 'mati'}</span>`; $('snd').classList.toggle('off', !sound); }; $('snd').onclick = () => { sound = !sound; store.set('sound', sound); sndText(); }; sndText();
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || document.body.dataset.screen !== 'game' || document.querySelector('dialog[open]') || !v) return; const h = sorted(), n = h.length;
  if (e.shiftKey && focus >= 0 && focus < n && /^Arrow(Left|Right)$/.test(e.key)) { const to = focus + (e.key === 'ArrowRight' ? 1 : -1); if (to >= 0 && to < n) { h.splice(to, 0, h.splice(focus, 1)[0]); manual = h; focus = to; render(false); } return; }
  if (e.key === 'ArrowRight') focus = (focus + 1) % n; else if (e.key === 'ArrowLeft') focus = (focus - 1 + n) % n;
  else if (e.target.tagName === 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) return;
  else if (e.key === ' ' && focus >= 0 && h[focus] !== undefined) return e.preventDefault(), tap(h[focus]); else if (e.key === 'Enter') return doPlay(); else if (e.key.toLowerCase() === 's') return doSkip(); else return;
  document.activeElement?.blur?.(); render(false);
});

$('name').value = store.get('name', ''); const hash = normCode(location.hash.slice(1)); if (hash.length === 5) $('room').value = hash;
try {
  scene = await createScene($('stage'), { onTap: tap, arena: cfg.arena, quality: store.get('gfx', undefined), onReorder: h => { manual = h; render(false); } });
  scene.onFrame((pos, narrow, W) => {
    if (document.body.dataset.screen !== 'game') return;
    let top = null; // label pemain seberang; label kanan bergeser kalau menindihnya. Di layar tegak gelembung chat naik ke atas label supaya wajah tetap terlihat
    for (const r of [2, 1, 3]) { const t = $('tag' + r), w = t.offsetWidth / 2 + 6; let [x, y] = pos(r); if (!top) top = [x, y, w]; else if (x > top[0] && Math.abs(y - top[1]) < 46) x = Math.max(x, top[0] + top[2] + w - 6); t.style.transform = `translate(${Math.round(Math.max(w, Math.min(W - w, x)))}px,${Math.round(Math.max(56, y)) + 200}px) translate(-50%,0)`;
      const b = $('say' + r); if (!b.hidden) { const h = b.offsetWidth / 2 + 6, up = Math.min(y, top[1]) - b.offsetHeight - 6, over = narrow && up >= 56; b.style.transform = `translate(${Math.round(Math.max(h, Math.min(W - h, x)))}px,${Math.round(over ? up : Math.max(56, y) + t.offsetHeight + 6)}px) translate(-50%,0)`; } }
  });
  drawAvatar(); scene.start(); $('loading').hidden = true; $('homeform').hidden = false; screen('home');
} catch (e) { console.error(e); $('loading').textContent = 'Perangkat ini tidak bisa menampilkan grafis 3D (WebGL). Coba browser lain.'; document.body.dataset.screen = 'home'; }
if (window.PK_TEST) window.pk = { get v() { return v; }, get solo() { return solo; }, scene, voice };
