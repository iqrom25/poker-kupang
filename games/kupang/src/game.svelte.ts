// Pengendali Poker Kupang: menghubungkan aturan, ruang (lawan bot atau main bersama), adegan 3D, dan tampilan Svelte.
import * as E from './engine.js';
import { chooseMove, chooseGift } from './bot.js';
import * as Room from './room.js';
import { cfgText } from './pengaturan.ts';
import { createOnline, joinOnline, resumeOnline, normCode } from '@dudumain/bersama/net.js';
import { LOCAL, cleanAvatar } from '@dudumain/bersama/avatar.js';
import { simpan } from '@dudumain/bersama/simpan.ts';
import { sfx, type Efek } from '@dudumain/bersama/sfx.ts';
import { Obrolan } from '@dudumain/bersama/ui/obrolan.svelte.ts';
import { Suara } from '@dudumain/bersama/ui/suara.svelte.ts';
import type { Cfg, View } from './types.ts';

type Langkah = { a: string; [k: string]: unknown };
type Link = { code: string; token: string; fast: () => boolean; send(m: object): Promise<boolean>; ice(): Promise<unknown>; close(leave: boolean): void };
type RoomState = { S: { phase: string }; due?: number | null };
type Solo = { room: RoomState; timer?: ReturnType<typeof setTimeout>; act(m: Langkah): void; show(): void };
type Scene = Awaited<ReturnType<typeof import('@dudumain/bersama/scene.js')['createScene']>>;

export const pt = (n: number) => String(n).replace('-', '−'); // poin bisa minus
export const cardsText = (c: number[]) => c.map(E.cardLabel).join(' ');
const SELESAI = ['end', 'over'];

export class Game {
  screen = $state<'load' | 'home' | 'lobby' | 'game'>('load');
  gagal = $state(false); // perangkat tidak bisa menampilkan 3D
  v = $state.raw<View | null>(null);
  cfg = $state.raw<Cfg>(E.cleanCfg({}) as Cfg);
  nama = $state(''); kode = $state(''); avatar = $state.raw<number[]>(cleanAvatar(null));
  sortBy = $state('rank'); sound = $state(true);
  sel = $state.raw(new Set<number>()); // kartu yang dipilih
  manual = $state.raw<number[] | null>(null); // susunan kartu hasil geser sendiri; null = ikut urutan otomatis
  homemsg = $state(''); lanjut = $state(''); sibuk = $state(false); // lanjut: tulisan tombol untuk meneruskan permainan
  toastTeks = $state(''); toastTampil = $state(false);
  peringatan = $state(''); jam = $state<number | null>(null);
  hasil = $state(false); bukaCfg = $state(false); bukaAvatar = $state(false); bukaAturan = $state(false);
  scene = $state.raw<Scene | null>(null);
  chat!: Obrolan; suara = $state.raw<Suara | null>(null);

  #solo: Solo | null = null; #link: Link | null = null; #focus = -1; #lastSeq = -1; #deadline = 0; #sending = false;
  #toastT: any; #warnT: any; #arenaT: any; #quitT = 0; #resetT = 0;
  tags: HTMLElement[] = []; balon: HTMLElement[] = []; // papan nama dan balon chat, digeser mengikuti pemain di adegan 3D

  constructor() { this.chat = new Obrolan(m => this.#link!.send(m), () => this.screen === 'game' && !this.hasil, () => this.bunyi('chat')); }

  // ---------- turunan dari keadaan ruang ----------
  myTurn = $derived(this.v?.phase === 'play' && this.v.turn === this.v.me);
  myGift = $derived(this.v?.phase === 'gift' && this.v.turn === this.v.me);
  scored = $derived(this.v?.cfg.end !== 'endless'); // endless dimainkan tanpa hitung poin
  pemilik = $derived(!!this.v && this.v.host === this.v.me);
  playable = $derived.by(() => { const v = this.v; return this.myTurn ? new Set<number>(E.legalPlays(this.#ctx(), v!.hand).flat()) : this.myGift ? new Set<number>(E.giftOptions(v!.hand)) : null; });
  sorted = $derived.by(() => {
    const v = this.v, m = this.manual; if (!v) return []; if (m) return [...m.filter(c => v.hand.includes(c)), ...v.hand.filter(c => !m.includes(c))];
    const gambar = (c: number) => E.isJoker(c) ? 9 : [1, 0, 3, 2][E.suit(c)];
    return [...v.hand].sort(this.sortBy === 'rank' ? (a, b) => E.rank(a) - E.rank(b) || a - b : (a, b) => gambar(a) - gambar(b) || E.rank(a) - E.rank(b));
  });
  pilihan = $derived.by(() => { const c = [...this.sel], v = this.v; if (!v || !c.length) return null; return (this.myTurn ? E.check(this.#ctx(), v.hand, c) : null)?.play || E.classify(c, v.cfg); });
  status = $derived.by((): { teks: string; cls: string } => {
    const v = this.v; if (!v || v.phase === 'lobby') return { teks: '', cls: '' }; if (this.peringatan) return { teks: this.peringatan, cls: 'warn' };
    const s = (teks: string, cls = '') => ({ teks, cls }), p = v.pile;
    const need = p && (p.rank === 16 ? 'Joker' : p.type === 'single' ? E.rankLabel(p.rank) + E.suitsText(p.suits) : p.type === 'run' ? `seri ${p.len} kartu ${E.suitsText(p.suits)} sampai ${E.rankLabel(p.rank)}` : `${E.describe(p)} ${E.rankLabel(p.rank)} ${E.suitsText(p.suits)}`);
    if (v.phase === 'ask') return v.ask ? s('Tanpa J, Q, K, joker. Kocok ulang?', 'mine') : s('Ada pemain yang boleh minta kocok ulang');
    if (v.phase === 'shown') return s('Kartu akan dikocok ulang');
    if (v.phase === 'discard') return s(`${this.names(v.turn)} memegang 4♣ dan membuka permainan`);
    if (v.phase === 'gift') return this.myGift ? s('Pilih kartu yang kamu berikan', 'mine') : s('Menunggu pemberian kartu');
    if (v.phase !== 'play') return s('Ronde selesai');
    if (this.myTurn) return s(!p ? v.opening && v.round === 1 ? 'Giliranmu: buka dengan 4♣' : 'Giliranmu: bebas menurunkan kartu' : this.playable!.size ? `Giliranmu: lawan ${need}` : `Tidak ada yang bisa melawan ${need}${v.cfg.autoSkip ? ', otomatis skip' : ''}`, 'mine');
    return s(v.hand.length ? `Giliran ${this.names(v.turn)}${v.passed[v.me] ? ', kamu menunggu meja bersih' : ''}` : `Kamu juara ${v.order.indexOf(v.me) + 1}. Giliran ${this.names(v.turn)}`);
  });
  bendera = $derived(this.v ? cfgText(this.v.cfg) : '');

  names(i: number) { return i === this.v!.me ? 'Kamu' : this.v!.seats[i].name; }
  #ctx() { const v = this.v!; return { cfg: v.cfg, pile: v.pile, round: v.round, opening: v.opening, counts: v.counts, me: v.me }; }

  // ---------- mulai ----------
  // Dipanggil sekali di browser, sesudah halaman tampil.
  async mulai(canvas: HTMLCanvasElement) {
    this.cfg = E.cleanCfg(simpan.get('cfg', {})) as Cfg; this.sortBy = simpan.get('sort', 'rank'); this.sound = simpan.get('sound', true);
    this.avatar = cleanAvatar(simpan.get('avatar', null)); this.nama = simpan.get('name', '');
    const hash = normCode(location.hash.slice(1)); if (hash.length === 5) this.kode = hash;
    this.suara = new Suara({ send: m => this.#link ? this.#link.send(m) : false, servers: () => this.#link!.ice(), toast: (t, ms) => this.toast(t, ms), nama: s => this.v?.seats[s]?.name });
    setInterval(() => this.#hitungMundur(), 200);
    try {
      const { createScene } = await import('@dudumain/bersama/scene.js');
      this.scene = await createScene(canvas, { onTap: (c: number) => this.tap(c), arena: this.cfg.arena, quality: simpan.get('gfx', undefined), onReorder: (h: number[]) => { this.manual = h; this.#gambar(false); } });
      this.scene.onFrame((pos: (r: number) => [number, number], narrow: boolean, W: number) => this.#tempel(pos, narrow, W));
      this.scene.start(); this.layar('home');
    } catch (e) { console.error(e); this.gagal = true; }
    if (window.PK_TEST) { const g = this; window.pk = { get v() { return g.v; }, get solo() { return g.#solo; }, scene: this.scene, voice: this.suara.voice, game: this }; }
  }
  foto = (list: number[][], view?: string): string[] => this.scene ? this.scene.portraits(list.map(a => cleanAvatar(a)), view) : [];
  bunyi(kind: Efek) { if (this.sound) sfx(kind); }

  layar(s: 'home' | 'lobby' | 'game') {
    this.screen = s; this.scene!.setMenu(s !== 'game'); if (s !== 'home') return;
    this.#obrolan(false); const n = simpan.get<{ code: string } | null>('net', null);
    this.lanjut = n ? `Kembali ke ruang ${n.code}` : simpan.get('save', null) ? 'Lanjutkan permainan' : '';
  }
  #obrolan(on: boolean) { this.chat.show(on); if (this.suara) this.suara.aktif = on; }
  // Papan nama mengikuti pemainnya. Label kanan bergeser kalau menindih label seberang. Di layar tegak balon chat naik ke atas label supaya wajah tetap terlihat.
  #tempel(pos: (r: number) => [number, number], narrow: boolean, W: number) {
    if (this.screen !== 'game') return; let top: [number, number, number] | null = null;
    for (const r of [2, 1, 3]) {
      const t = this.tags[r]; if (!t) continue; const w = t.offsetWidth / 2 + 6; let [x, y] = pos(r);
      if (!top) top = [x, y, w]; else if (x > top[0] && Math.abs(y - top[1]) < 46) x = Math.max(x, top[0] + top[2] + w - 6);
      t.style.transform = `translate(${Math.round(Math.max(w, Math.min(W - w, x)))}px,${Math.round(Math.max(56, y)) + 200}px) translate(-50%,0)`;
      const b = this.balon[r]; if (b && !b.hidden) { const h = b.offsetWidth / 2 + 6, up = Math.min(y, top[1]) - b.offsetHeight - 6, over = narrow && up >= 56; b.style.transform = `translate(${Math.round(Math.max(h, Math.min(W - h, x)))}px,${Math.round(over ? up : Math.max(56, y) + t.offsetHeight + 6)}px) translate(-50%,0)`; }
    }
  }

  // ---------- pesan singkat dan hitung mundur ----------
  toast(t: string, ms = 2600) { this.toastTeks = t; this.toastTampil = true; clearTimeout(this.#toastT); this.#toastT = setTimeout(() => this.toastTampil = false, ms); }
  warn(t: string) { this.peringatan = t; clearTimeout(this.#warnT); this.#warnT = setTimeout(() => this.peringatan = '', 2200); }
  // Merah dan berbunyi di 5 detik terakhir giliran sendiri.
  #hitungMundur() {
    const n = this.v && this.#deadline ? Math.max(0, Math.ceil((this.#deadline - performance.now()) / 1000)) : null; if (n === this.jam) return;
    this.jam = n; if (n !== null && n > 0 && n <= 5 && (this.v!.ask || this.myTurn || this.myGift)) this.bunyi('tick');
  }

  // ---------- pengaturan dan avatar ----------
  setCfg(k: string, val: unknown) {
    this.cfg = E.cleanCfg({ ...this.cfg, [k]: val }) as Cfg; clearTimeout(this.#arenaT);
    if (k === 'arena') this.#arenaT = setTimeout(() => this.scene!.setArena(this.cfg.arena), 160); // arena baru dipasang setelah pilihannya diam sebentar, supaya tombolnya langsung menanggapi
    simpan.set('cfg', this.cfg);
  }
  kirimCfg() { if (this.v?.phase === 'lobby' && this.pemilik) this.#link?.send({ a: 'cfg', cfg: this.cfg }); }
  pengaturanRuang() { this.cfg = E.cleanCfg(this.v!.cfg) as Cfg; this.bukaCfg = true; } // pemilik baru melanjutkan pengaturan ruang, bukan pengaturannya sendiri
  setAvatar(a: number[]) { this.avatar = cleanAvatar(a); simpan.set('avatar', this.avatar); }
  kirimAvatar() { this.#link?.send({ a: 'avatar', av: this.avatar }); }
  gantiBunyi() { this.sound = !this.sound; simpan.set('sound', this.sound); }
  gantiUrutan() { if (this.manual) this.manual = null; else this.sortBy = this.sortBy === 'rank' ? 'suit' : 'rank'; simpan.set('sort', this.sortBy); this.#gambar(false); }

  // ---------- masuk dan keluar ruang ----------
  #namaku() { const n = Room.cleanName(this.nama || 'Kamu'); if (this.nama) simpan.set('name', n); return n; }
  #hooks = { onState: (v: View) => this.#onView(v), onLost: (m: string) => this.goHome(m, false), onError: (t: string) => this.warn(t), onNet: (ok: boolean) => ok ? this.toast('Tersambung lagi', 1200) : this.toast('Sambungan terputus, mencoba lagi…', 60000) };
  async #online(text: string, f: () => Promise<unknown>) {
    this.sibuk = true; this.homemsg = text;
    try {
      const link = this.#link = await f() as Link; link.fast = () => this.suara!.voice.linking; if (this.v) this.suara!.take(this.v);
      simpan.set('net', { code: link.code, token: link.token }); this.homemsg = '';
    } catch (err) { const e = err as Error & { gone?: boolean }; if (e.gone) simpan.set('net', null); this.homemsg = window.claude ? 'Main bersama aktif sesudah game ini di-hosting di Vercel.' : e.message; if (e.gone) this.layar('home'); }
    this.sibuk = false;
  }
  lawanBot() { this.#runSolo(Room.createRoom({ cfg: this.cfg, name: this.#namaku(), av: this.avatar, now: Date.now() }) as RoomState); this.#solo!.act({ a: 'next' }); }
  teruskan() {
    const n = simpan.get<{ code: string; token: string } | null>('net', null), s = simpan.get<RoomState | null>('save', null);
    if (n) this.#online('Menyambung…', () => resumeOnline(n.code, n.token, this.#hooks)); else if (s) { this.#runSolo(s); this.#solo!.show(); }
  }
  buatRuang() { this.#online('Membuat ruang…', () => createOnline(this.#namaku(), this.avatar, this.cfg, this.#hooks)); }
  gabung() {
    const code = normCode(this.kode); if (code.length !== 5) { this.homemsg = 'Kode undangan terdiri dari 5 huruf atau angka.'; return; }
    this.#online('Menyambung…', () => joinOnline(code, this.#namaku(), this.avatar, this.#hooks));
  }
  goHome(msg = '', leave = true) {
    const scene = this.scene!; clearTimeout(this.#solo?.timer); this.suara!.close(); this.#link?.close(leave); if (this.#link) simpan.set('net', null);
    this.#solo = this.#link = null; this.v = null; this.manual = null; this.#lastSeq = -1; this.sel = new Set(); this.hasil = false;
    scene.clearTable(); scene.setHand([], null, this.sel); scene.setTurn(-1); scene.setPeople(LOCAL.slice(0, 3)); scene.setArena(this.cfg.arena); this.homemsg = msg; this.layar('home');
  }
  keluar() { if (this.#solo || Date.now() - this.#quitT < 3000) return this.goHome(); this.#quitT = Date.now(); this.toast('Tekan Keluar sekali lagi. Tempatmu diganti bot.'); }
  reset() { if (Date.now() - this.#resetT < 3000) { this.#resetT = 0; this.send({ a: 'reset' }); return; } this.#resetT = Date.now(); this.toast('Tekan Reset sekali lagi. Semua kembali ke lobby dan poin mulai dari nol.', 3000); }
  // Main lawan bot: ruang yang sama seperti di server, dijalankan di browser ini.
  #runSolo(room: RoomState) {
    const show = () => { clearTimeout(solo.timer); const now = Date.now(); simpan.set('save', room.S.phase === 'over' ? null : room); this.#onView(Room.view(room, 0, now) as View); if (this.#solo === solo && room.due) solo.timer = setTimeout(step, Math.max(0, room.due - now)); };
    const step = () => { if (this.#solo !== solo) return; Room.tick(room, Date.now()); show(); };
    const solo: Solo = { room, show, act: m => { const r = Room.act(room, 0, m, Date.now()) as { err?: string }; if (r.err) this.warn(r.err); else show(); } };
    this.#solo = solo;
  }
  async send(m: Langkah) {
    if (this.#solo) return this.#solo.act(m);
    if (!this.#link || this.#sending) return; this.#sending = true; try { await this.#link.send(m); } finally { this.#sending = false; }
  }

  // ---------- keadaan baru dari ruang ----------
  #onView(state: View) {
    const old = this.v, scene = this.scene!, v = this.v = state, usai = SELESAI.includes(v.phase); scene.setArena(v.cfg.arena || 'pantai');
    if (old?.code && old.host !== v.host && v.phase !== 'lobby') this.toast(v.host === v.me ? 'Sekarang kamu pemilik ruang.' : `Sekarang ${v.seats[v.host].name} pemilik ruang.`, 3500);
    if (v.phase === 'lobby') {
      if (old && old.phase !== 'lobby') { this.manual = null; this.#lastSeq = -1; this.#deadline = 0; this.sel = new Set(); this.hasil = false; scene.clearTable(); scene.setHand([], null, this.sel); scene.setTurn(-1); } // ruang direset
      if (this.screen !== 'lobby') this.layar('lobby'); this.#bicara(); return;
    }
    if (this.screen !== 'game') { this.bukaCfg = false; this.layar('game'); }
    const fresh = v.seq !== this.#lastSeq; this.#lastSeq = v.seq; this.#deadline = v.ask || v.limit ? performance.now() + v.wait : 0;
    if (fresh) {
      this.sel = new Set([...this.sel].filter(c => v.hand.includes(c)));
      if (old?.round !== v.round || old.deals !== v.deals || SELESAI.includes(old.phase) && !usai) { this.sel = new Set(); this.#focus = -1; this.manual = null; scene.clearTable(); this.hasil = false; }
      if (v.phase === 'discard') this.toast('Semua kartu 3 dibuang. ' + v.threes.map((c, i) => c.length ? `${this.names(i)}: ${cardsText(c)}` : '').filter(Boolean).join(', '), 3100);
      if (v.phase === 'gift') this.toast(v.me === v.gift.from ? 'Kamu juara 4: beri kartu terbesarmu ke ' + this.names(v.gift.to) : `${this.names(v.gift.from)} memberi kartu terbesar ke ${v.me === v.gift.to ? 'kamu' : this.names(v.gift.to)}`);
      if (old?.phase === 'gift' && v.phase === 'play' && v.giftCard !== null) this.toast(v.me === v.gift.to ? `Kamu menerima ${E.cardLabel(v.giftCard)}` : `Kamu memberi ${E.cardLabel(v.giftCard)}`);
      if (v.trick.length && old && JSON.stringify(old.trick) !== JSON.stringify(v.trick)) this.bunyi('card');
      if (old && old.order.length < v.order.length && v.phase === 'play') this.toast(`${this.names(v.order.at(-1)!)} juara ${v.order.length}!`);
      if (v.turn === v.me && v.phase === 'play' && (old?.turn !== v.me || old?.phase !== 'play')) this.bunyi('turn');
    }
    if (v.ask && !old?.ask) this.bunyi('turn'); if (v.shown && !old?.shown) this.bunyi('card');
    this.#gambar(fresh); this.#bicara();
    if (!usai) this.hasil = false; else if (!this.hasil) setTimeout(() => this.#tampilkanHasil(), 1300);
  }
  #tampilkanHasil() { const v = this.v; if (!v || !SELESAI.includes(v.phase) || this.hasil) return; this.hasil = true; if (this.urutanHasil()[0] === v.me) this.bunyi('win'); }
  urutanHasil() { const v = this.v!; return v.phase === 'over' ? [0, 1, 2, 3].sort((a, b) => v.scores[b] - v.scores[a] || v.wins[b] - v.wins[a]) : v.order; }
  #bicara() { const v = this.v!; if (!v.code) return; if (!this.chat.tampil) this.#obrolan(true); this.chat.take(v.chat, v.me); this.suara!.take(v); }
  // Memperbarui adegan 3D. Tampilan HTML mengikuti sendiri dari keadaan di atas.
  #gambar(fresh: boolean) {
    const v = this.v, scene = this.scene!; if (!v || v.phase === 'lobby') return;
    scene.setPeople([1, 2, 3].map(r => cleanAvatar(v.seats[(v.me + r) % 4].av))); if (fresh) scene.setTrick(v.trick, v.seq, v.me);
    scene.setHand(this.sorted, this.playable, this.sel, this.#focus); scene.setCounts(v.counts, v.me); scene.setTurn(['play', 'gift'].includes(v.phase) ? (v.turn - v.me + 4) % 4 : -1);
  }

  // ---------- langkah pemain ----------
  #pilih(s: Iterable<number>) { this.sel = new Set(s); this.#gambar(false); }
  tap(c: number) {
    const v = this.v; if (!v || v.phase === 'lobby') return;
    if (this.myGift) return this.playable!.has(c) ? this.#pilih([c]) : this.warn('Itu bukan kartu terbesarmu.');
    const sel = new Set(this.sel); if (sel.delete(c)) return this.#pilih(sel);
    const single = v.pile?.type === 'single' && this.myTurn, four = single && v.pile!.rank === 16 && this.playable!.has(c); // joker hanya kalah oleh 4 daun: sekali ketuk, keempatnya terpilih
    if (single) sel.clear(); for (const k of four ? v.hand.filter(k => E.rank(k) === E.rank(c)) : [c]) sel.add(k); this.#pilih(sel);
  }
  mainkan() {
    const c = [...this.sel]; if (!c.length || !this.v) return; if (this.myGift) { this.send({ a: 'gift', c: c[0] }); return; }
    if (!this.myTurn) return; const r = E.check(this.#ctx(), this.v.hand, c); if (r.err) return this.warn(r.err); this.send({ a: 'play', c });
  }
  skip() { if (this.myTurn && this.v!.pile) { this.sel = new Set(); this.bunyi('skip'); this.send({ a: 'pass' }); } }
  saran() {
    const v = this.v!; if (this.myGift) return this.#pilih([chooseGift(v.hand, v.cfg)]); if (!this.myTurn) return;
    const m = chooseMove(this.#ctx(), v.hand); if (!m) return this.warn(this.playable!.size ? 'Saran: skip dulu, simpan kartumu.' : 'Saran: skip.'); this.#pilih(m);
  }
  tombol(e: KeyboardEvent) {
    const el = e.target as HTMLElement; if (el.tagName === 'INPUT' || this.screen !== 'game' || document.querySelector('dialog[open]') || !this.v) return;
    const h = [...this.sorted], n = h.length, f = this.#focus;
    if (e.shiftKey && f >= 0 && f < n && /^Arrow(Left|Right)$/.test(e.key)) { const to = f + (e.key === 'ArrowRight' ? 1 : -1); if (to >= 0 && to < n) { h.splice(to, 0, h.splice(f, 1)[0]); this.manual = h; this.#focus = to; this.#gambar(false); } return; }
    if (e.key === 'ArrowRight') this.#focus = (f + 1) % n; else if (e.key === 'ArrowLeft') this.#focus = (f - 1 + n) % n;
    else if (el.tagName === 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) return;
    else if (e.key === ' ' && f >= 0 && h[f] !== undefined) { e.preventDefault(); return this.tap(h[f]); }
    else if (e.key === 'Enter') return this.mainkan(); else if (e.key.toLowerCase() === 's') return this.skip(); else return;
    (document.activeElement as HTMLElement | null)?.blur?.(); this.#gambar(false);
  }
}
