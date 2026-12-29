// Klien main bersama: mengirim langkah ke /api/room dan mengambil keadaan terbaru secara berkala.
import { DATA_FORMAT } from '../room/data-format.js';

export const normCode = (s) =>
  String(s || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 5);

async function call(body) {
  let r;
  let j;
  try {
    r = await fetch('/api/room', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ f: DATA_FORMAT, ...body }),
      signal: AbortSignal.timeout(12000)
    });
    j = await r.json();
  } catch {
    r = null;
  }
  if (!r) {
    throw Object.assign(Error('Server main bersama tidak bisa dijangkau. Periksa internetmu.'), {
      retry: true
    });
  }
  if (!r.ok) {
    throw Object.assign(Error(j.err || 'Server bermasalah.'), {
      retry: r.status >= 500,
      gone: r.status === 404,
      game: j.game
    });
  }
  return j;
}
export const findRoomGame = (code) => call({ a: 'cek', code }).then((r) => r.game); // permainan apa yang dimainkan di ruang itu
export const createOnline = (game, name, av, cfg, h) =>
  call({ a: 'create', game, name, av, cfg }).then((r) => session(r.code, r.token, r.state, h));
export const joinOnline = (game, code, name, av, h) =>
  call({ a: 'join', game, code, name, av }).then((r) => session(code, r.token, r.state, h));
export const resumeOnline = (code, token, h) =>
  call({ a: 'poll', code, token }).then((r) => session(code, token, r.state, h));

// Jeda bertanya ke server: sering saat menunggu orang, jarang saat giliran sendiri.
function pollDelay({ phase, turn, me }) {
  if (phase === 'lobby' || phase === 'end') {
    return 1500;
  }
  if (phase === 'over') {
    return 3000;
  }
  return turn === me && ['play', 'gift'].includes(phase) ? 2000 : 900;
}

function session(code, token, first, { onState, onLost, onError, onNet }) {
  let last = null;
  let heard = 0;
  let sig = 0;
  let fast = () => false;
  let timer;
  let dead = false;
  let fails = 0;
  const take = (r) => {
    if (!dead && r.state && (!last || r.state.v > last.v)) {
      last = r.state;
      heard = Math.max(heard, last.chat?.at(-1)?.i || 0);
      sig = Math.max(sig, last.sig?.at(-1)?.i || 0);
      onState(last);
    } else if (r.wait !== undefined && last) {
      last.wait = r.wait;
    }
  };
  const next = () => {
    if (dead) {
      return;
    }
    clearTimeout(timer);
    let ms = pollDelay(last);
    // suara sedang menyambung
    if (fast()) {
      ms = Math.min(ms, 700);
    }
    if (last.wait != null) {
      ms = Math.min(ms, Math.max(200, last.wait + 60));
    }
    if (document.hidden) {
      ms = Math.max(ms, 5000);
    }
    timer = setTimeout(poll, fails ? Math.min(8000, 1000 * 2 ** fails) : ms);
  };
  const bad = (e) => {
    if (dead) {
      return;
    }
    if (!e.retry) {
      dead = true;
      clearTimeout(timer);
      onLost(e.message);
      return;
    }
    fails++;
    if (fails === 2) {
      onNet(false);
    }
  };
  const good = (r) => {
    if (fails > 1) {
      onNet(true);
    }
    fails = 0;
    take(r);
  };
  async function poll() {
    try {
      good(await call({ a: 'poll', code, token, v: last.v, heard, sig }));
    } catch (e) {
      bad(e);
    }
    next();
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !dead) {
      clearTimeout(timer);
      poll();
    }
  });
  take({ state: first });
  next();
  return {
    code,
    token,
    ice: () => call({ a: 'ice', code, token }).then((r) => r.ice),
    set fast(f) {
      fast = f;
    },
    async send(m) {
      let ok = false;
      clearTimeout(timer);
      try {
        const r = await call({ a: 'act', code, token, v: last.v, heard, sig, m });
        ok = !r.err;
        good(r);
        if (r.err) {
          onError(r.err);
        }
      } catch (e) {
        if (e.retry) {
          onError('Belum terkirim, coba lagi.');
        }
        bad(e);
      }
      next();
      return ok;
    },
    close(leave) {
      dead = true;
      clearTimeout(timer);
      if (leave) {
        call({ a: 'leave', code, token }).catch(() => {});
      }
    }
  };
}
