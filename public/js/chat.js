// Obrolan dan emot saat main bersama: panel chat, pilihan emot, dan balon di atas meja.
import { EMOTES } from './room.js';
const $ = id => document.getElementById(id);
const QUICK = ['Mantap!', 'Cepat e!', 'Sabar dulu', 'Ampun!'];
const SHOW_MS = 5000;

// send(m) mengirim langkah ke server dan mengembalikan true bila diterima. onNew dipanggil saat ada pesan dari pemain lain.
export function createChat({ send, onNew }) {
  let last = 0, me = 0, unread = 0; const timers = {};
  const open = on => {
    $('chat').hidden = !on; $('emotes').hidden = true; $('emote').setAttribute('aria-expanded', false); $('chatbtn').setAttribute('aria-expanded', on);
    if (on) { unread = 0; badge(); $('chatlog').scrollTop = 1e6; if (matchMedia('(hover:hover)').matches) $('chattext').focus(); }
  };
  const badge = () => { $('unread').hidden = !unread; $('unread').textContent = unread > 9 ? '9+' : unread; $('chatbtn').setAttribute('aria-label', unread ? `Chat, ${unread} pesan baru` : 'Chat'); };
  const tiles = $('emotes');
  tiles.innerHTML = `<div>${EMOTES.map((e, i) => `<button id="em-${i}">${e}</button>`).join('')}</div><div class="quick">${QUICK.map((q, i) => `<button id="qk-${i}">${q}</button>`).join('')}</div>`;
  tiles.onclick = e => { const [k, i] = (e.target.id || '').split('-'); if (k !== 'em' && k !== 'qk') return; send(k === 'em' ? { a: 'say', e: +i } : { a: 'say', t: QUICK[i] }); toggleEmotes(false); };
  const toggleEmotes = on => { tiles.hidden = !on; $('emote').setAttribute('aria-expanded', on); };
  $('emote').onclick = () => toggleEmotes(tiles.hidden);
  $('chatbtn').onclick = () => open(true); $('chatclose').onclick = () => { open(false); $('chatbtn').focus(); };
  $('chat').addEventListener('keydown', e => { if (e.key === 'Escape') $('chatclose').click(); });
  addEventListener('pointerdown', e => { if (!tiles.hidden && !e.target.closest('#emotes,#emote')) toggleEmotes(false); });
  $('chatform').onsubmit = async e => { e.preventDefault(); const f = $('chattext'), t = f.value.trim(); if (!t) return; f.value = ''; if (!await send({ a: 'say', t }) && !f.value) f.value = t; };

  function bubble(m) { // balon di dekat pemainnya; di lobi dan layar hasil muncul di sebelah tombol chat
    const table = document.body.dataset.screen === 'game' && !$('result').open, id = table ? 'say' + (m.s - me + 4) % 4 : 'peek', b = $(id);
    b.textContent = m.e !== undefined ? (table ? '' : m.n + ' ') + EMOTES[m.e] : table ? m.t : `${m.n}: ${m.t}`;
    b.className = 'say' + (m.e !== undefined && table ? ' emo' : ''); b.hidden = false; b.style.animation = 'none'; b.offsetWidth; b.style.animation = '';
    clearTimeout(timers[id]); timers[id] = setTimeout(() => b.hidden = true, SHOW_MS);
  }
  function line(m) {
    const li = document.createElement('li'), b = document.createElement('b'); b.textContent = m.s === me ? 'Kamu' : m.n; li.className = m.s === me ? 'me' : '';
    const s = document.createElement('span'); if (m.e !== undefined) s.className = 'emo'; s.textContent = m.e !== undefined ? EMOTES[m.e] : m.t; li.append(b, s); return li;
  }
  return {
    take(list, seat) { // list hanya berisi pesan yang belum pernah diterima
      me = seat; const first = !last, fresh = (list || []).filter(m => m.i > last); if (!fresh.length) return;
      last = fresh.at(-1).i; const log = $('chatlog'), end = log.scrollHeight - log.scrollTop - log.clientHeight < 60;
      log.append(...fresh.map(line)); while (log.children.length > 80) log.firstChild.remove(); $('chatempty').hidden = true; if (end) log.scrollTop = 1e6;
      if (first && fresh.length > 1) return; // riwayat saat kembali ke ruang tidak dimunculkan sebagai balon
      const others = fresh.filter(m => m.s !== me); fresh.forEach(bubble); if (others.length) onNew(); if ($('chat').hidden) { unread += others.length; badge(); }
    },
    show(on) { $('social').hidden = !on; if (!on) { open(false); last = unread = 0; badge(); $('chatlog').replaceChildren(); $('chatempty').hidden = false; $('chattext').value = ''; for (const id of ['say0', 'say1', 'say2', 'say3', 'peek']) $(id).hidden = true; } }
  };
}
