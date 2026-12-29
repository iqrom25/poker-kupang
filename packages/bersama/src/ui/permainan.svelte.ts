// Pengendali dasar untuk semua permainan: masuk dan keluar ruang (lawan bot atau main bersama), adegan 3D, pengaturan, dan pesan singkat.
// Tiap permainan menurunkan kelas ini dan mengisi bagian yang khusus: aturan, urutan kartu, status giliran, dan apa yang digambar di meja.
import { createOnline, joinOnline, resumeOnline, normCode } from '../net.js';
import { halaman } from '../halaman.js';
import { LOCAL, cleanAvatar } from '../avatar.js';
import { cleanName } from '../ruang.js';
import { simpan } from '../simpan.ts';
import { sfx, type Efek } from '../sfx.ts';
import { Obrolan, type Pesan } from './obrolan.svelte.ts';
import { Suara } from './suara.svelte.ts';

export type CfgDasar = { arena: string; timer: number; bot: string };
export type Kursi = { name: string; av: number[]; bot: boolean; away?: boolean };
// Bagian dari Room.view() yang sama di semua permainan.
export type ViewDasar<C> = {
  v: number;
  seq: number;
  phase: string;
  me: number;
  host: number;
  code: string | null;
  cfg: C;
  seats: Kursi[];
  round: number;
  deals?: number;
  turn: number;
  hand: number[];
  counts: number[];
  limit?: unknown;
  wait: number;
  chat?: Pesan[];
  voice?: ({ id: string; mic: boolean } | null)[];
};
export type Langkah = { a: string; [k: string]: unknown };
export type Scene = Awaited<ReturnType<(typeof import('../scene.js'))['createScene']>>;
export type Info = {
  id: string;
  nama: string;
  alamat: string; // id: nama permainan di server, alamat: halamannya, misalnya 'kupang'
  awalan: string; // awalan simpanan di browser, supaya pengaturan dan permainan tersimpan tiap permainan tidak tertukar
  urut?: 'rank' | 'suit'; // urutan kartu bawaan
  papan?: boolean; // meja dilihat dari lebih atas, untuk kartu yang disusun berjajar
  Ruang: RuangModul;
  cleanCfg: (c: unknown) => unknown;
};
// Modul ruang sebuah permainan, hasil buatRuang() di ruang.js.
type RuangModul = {
  createRoom(options: object): unknown;
  view(room: RoomState, seat: number, now: number): unknown;
  tick(room: RoomState, now: number): boolean;
  act(room: RoomState, seat: number, m: Langkah, now: number): { err?: string; ok?: boolean };
};
type Timer = ReturnType<typeof setTimeout>;
type Link = {
  code: string;
  token: string;
  fast: () => boolean;
  send(m: object): Promise<boolean>;
  ice(): Promise<unknown>;
  close(leave: boolean): void;
};
type RoomState = { S: { phase: string }; due?: number | null };
type Solo = {
  room: RoomState;
  timer?: Timer;
  act(m: Langkah): void;
  show(): void;
};

const SELESAI = ['end', 'over'];

export abstract class Permainan<
  C extends CfgDasar = CfgDasar,
  V extends ViewDasar<C> = ViewDasar<C>
> {
  screen = $state<'load' | 'home' | 'lobby' | 'game'>('load');
  gagal = $state(false); // perangkat tidak bisa menampilkan 3D
  v = $state.raw<V | null>(null);
  cfg = $state.raw<C>(null as unknown as C);
  nama = $state('');
  kode = $state('');
  avatar = $state.raw<number[]>(cleanAvatar(null));
  sortBy = $state('rank');
  sound = $state(true);
  sel = $state.raw(new Set<number>()); // kartu yang dipilih
  manual = $state.raw<number[] | null>(null); // susunan kartu hasil geser sendiri; null = ikut urutan otomatis
  homemsg = $state('');
  lanjut = $state('');
  sibuk = $state(false); // lanjut: tulisan tombol untuk meneruskan permainan
  toastTeks = $state('');
  toastTampil = $state(false);
  peringatan = $state('');
  jam = $state<number | null>(null);
  hasil = $state(false);
  bukaCfg = $state(false);
  bukaAvatar = $state(false);
  bukaAturan = $state(false);
  scene = $state.raw<Scene | null>(null);
  chat: Obrolan;
  suara = $state.raw<Suara | null>(null);
  tags: HTMLElement[] = [];
  balon: HTMLElement[] = []; // papan nama dan balon chat, digeser mengikuti pemain di adegan 3D

  protected solo: Solo | null = null;
  protected link: Link | null = null;
  protected focus = -1;
  #lastSeq = -1;
  #deadline = 0;
  #sending = false;
  #toastT?: Timer;
  #warnT?: Timer;
  #arenaT?: Timer;
  #quitT = 0;
  #resetT = 0;

  constructor(public info: Info) {
    this.cfg = info.cleanCfg({}) as C;
    this.chat = new Obrolan(
      (m) => this.link!.send(m),
      () => this.screen === 'game' && !this.hasil,
      () => this.bunyi('chat')
    );
  }

  // ---------- diisi tiap permainan ----------
  abstract readonly sorted: number[]; // kartuku, sudah diurutkan
  abstract readonly bendera: string; // ringkasan pengaturan ruang
  abstract readonly giliran: boolean; // permainan menunggu langkahku
  protected abstract gambar(fresh: boolean): void; // memperbarui adegan 3D. Tampilan HTML mengikuti sendiri dari keadaan di atas.
  protected abstract kabar(old: V | null, v: V): void; // keadaan berubah: bunyi dan pesan singkat
  protected abstract menang(): boolean; // aku pemenang di papan hasil
  abstract tap(c: number): void;
  abstract mainkan(): void;
  protected tombolLain(_e: KeyboardEvent): boolean {
    return false;
  }

  // ---------- turunan dari keadaan ruang ----------
  pemilik = $derived(!!this.v && this.v.host === this.v.me);
  names(i: number) {
    return i === this.v!.me ? 'Kamu' : this.v!.seats[i].name;
  }
  // Susunan hasil geser sendiri, atau null kalau memakai urutan otomatis.
  protected susunan(v: V) {
    const m = this.manual;
    return m && [...m.filter((c) => v.hand.includes(c)), ...v.hand.filter((c) => !m.includes(c))];
  }

  // ---------- mulai ----------
  #baca<T>(k: string, d: T) {
    return simpan.get<T>(this.info.awalan + k, d);
  }
  #tulis(k: string, v: unknown) {
    simpan.set(this.info.awalan + k, v);
  }
  // Dipanggil sekali di browser, sesudah halaman tampil. Nama, avatar, dan bunyi dipakai bersama oleh semua permainan.
  async mulai(canvas: HTMLCanvasElement) {
    this.cfg = this.info.cleanCfg(this.#baca('cfg', {})) as C;
    this.sortBy = this.#baca('sort', this.info.urut ?? 'rank');
    this.sound = simpan.get('sound', true);
    this.avatar = cleanAvatar(simpan.get('avatar', null));
    this.nama = simpan.get('name', '');
    const hash = normCode(location.hash.slice(1));
    if (hash.length === 5) {
      this.kode = hash;
    }
    this.suara = new Suara({
      send: (m) => (this.link ? this.link.send(m) : false),
      servers: () => this.link!.ice(),
      toast: (t, ms) => this.toast(t, ms),
      nama: (s) => this.v?.seats[s]?.name
    });
    setInterval(() => this.#hitungMundur(), 200);
    try {
      const { createScene } = await import('../scene.js');
      this.scene = await createScene(canvas, {
        onTap: (c: number) => this.tap(c),
        arena: this.cfg.arena,
        papan: !!this.info.papan,
        quality: simpan.get('gfx', undefined),
        onReorder: (h: number[]) => {
          this.manual = h;
          this.gambar(false);
        }
      });
      this.scene.onFrame((pos: (r: number) => [number, number], narrow: boolean, W: number) =>
        this.#tempel(pos, narrow, W)
      );
      this.scene.start();
      this.layar('home');
    } catch (e) {
      console.error(e);
      this.gagal = true;
    }
    if (window.PK_TEST) {
      window.pk = this; // untuk mencoba-coba dari konsol browser
    }
  }
  foto = (list: number[][], view?: string): string[] =>
    this.scene
      ? this.scene.portraits(
          list.map((a) => cleanAvatar(a)),
          view
        )
      : [];
  bunyi(kind: Efek) {
    if (this.sound) {
      sfx(kind);
    }
  }

  layar(s: 'home' | 'lobby' | 'game') {
    this.screen = s;
    this.scene!.setMenu(s !== 'game');
    if (s !== 'home') {
      return;
    }
    this.#obrolan(false);
    const n = this.#baca<{ code: string } | null>('net', null);
    this.lanjut = n
      ? `Kembali ke ruang ${n.code}`
      : this.#baca('save', null)
        ? 'Lanjutkan permainan'
        : '';
  }
  #obrolan(on: boolean) {
    this.chat.show(on);
    if (this.suara) {
      this.suara.aktif = on;
    }
  }
  // Papan nama mengikuti pemainnya. Label kanan bergeser kalau menindih label seberang. Di layar tegak balon chat naik ke atas label supaya wajah tetap terlihat.
  #tempel(pos: (r: number) => [number, number], narrow: boolean, W: number) {
    if (this.screen !== 'game') {
      return;
    }
    let top: [number, number, number] | null = null;
    for (const r of [2, 1, 3]) {
      const t = this.tags[r];
      if (!t) {
        continue;
      }
      const w = t.offsetWidth / 2 + 6;
      let [x, y] = pos(r);
      if (!top) {
        top = [x, y, w];
      } else if (x > top[0] && Math.abs(y - top[1]) < 46) {
        x = Math.max(x, top[0] + top[2] + w - 6);
      }
      t.style.transform = `translate(${Math.round(Math.max(w, Math.min(W - w, x)))}px,${Math.round(Math.max(56, y)) + 200}px) translate(-50%,0)`;
      const b = this.balon[r];
      if (b && !b.hidden) {
        const h = b.offsetWidth / 2 + 6;
        const up = Math.min(y, top[1]) - b.offsetHeight - 6;
        const over = narrow && up >= 56;
        b.style.transform = `translate(${Math.round(Math.max(h, Math.min(W - h, x)))}px,${Math.round(over ? up : Math.max(56, y) + t.offsetHeight + 6)}px) translate(-50%,0)`;
      }
    }
  }

  // ---------- pesan singkat dan hitung mundur ----------
  toast(t: string, ms = 2600) {
    this.toastTeks = t;
    this.toastTampil = true;
    clearTimeout(this.#toastT);
    this.#toastT = setTimeout(() => (this.toastTampil = false), ms);
  }
  warn(t: string) {
    this.peringatan = t;
    clearTimeout(this.#warnT);
    this.#warnT = setTimeout(() => (this.peringatan = ''), 2200);
  }
  // Merah dan berbunyi di 5 detik terakhir giliran sendiri.
  #hitungMundur() {
    const n =
      this.v && this.#deadline
        ? Math.max(0, Math.ceil((this.#deadline - performance.now()) / 1000))
        : null;
    if (n === this.jam) {
      return;
    }
    this.jam = n;
    if (n !== null && n > 0 && n <= 5 && this.giliran) {
      this.bunyi('tick');
    }
  }
  // hitung mundur ditampilkan
  protected adaBatas(v: V): boolean {
    return !!v.limit;
  }

  // ---------- pengaturan dan avatar ----------
  setCfg(k: string, val: unknown) {
    this.cfg = this.info.cleanCfg({ ...this.cfg, [k]: val }) as C;
    clearTimeout(this.#arenaT);
    // arena baru dipasang setelah pilihannya diam sebentar, supaya tombolnya langsung menanggapi
    if (k === 'arena') {
      this.#arenaT = setTimeout(() => this.scene!.setArena(this.cfg.arena), 160);
    }
    this.#tulis('cfg', this.cfg);
  }
  kirimCfg() {
    if (this.v?.phase === 'lobby' && this.pemilik) {
      this.link?.send({ a: 'cfg', cfg: this.cfg });
    }
  }
  // pemilik baru melanjutkan pengaturan ruang, bukan pengaturannya sendiri
  pengaturanRuang() {
    this.cfg = this.info.cleanCfg(this.v!.cfg) as C;
    this.bukaCfg = true;
  }
  setAvatar(a: number[]) {
    this.avatar = cleanAvatar(a);
    simpan.set('avatar', this.avatar);
  }
  kirimAvatar() {
    this.link?.send({ a: 'avatar', av: this.avatar });
  }
  gantiBunyi() {
    this.sound = !this.sound;
    simpan.set('sound', this.sound);
  }
  gantiUrutan() {
    if (this.manual) {
      this.manual = null;
    } else {
      this.sortBy = this.sortBy === 'rank' ? 'suit' : 'rank';
    }
    this.#tulis('sort', this.sortBy);
    this.gambar(false);
  }

  // ---------- masuk dan keluar ruang ----------
  #namaku() {
    const n = cleanName(this.nama || 'Kamu');
    if (this.nama) {
      simpan.set('name', n);
    }
    return n;
  }
  #hooks = {
    onState: (v: V) => this.#onView(v),
    onLost: (m: string) => this.goHome(m, false),
    onError: (t: string) => this.warn(t),
    onNet: (ok: boolean) =>
      ok
        ? this.toast('Tersambung lagi', 1200)
        : this.toast('Sambungan terputus, mencoba lagi…', 60000)
  };
  async #online(text: string, f: () => Promise<unknown>) {
    this.sibuk = true;
    this.homemsg = text;
    try {
      const link = (this.link = (await f()) as Link);
      link.fast = () => this.suara!.voice.linking;
      if (this.v) {
        this.suara!.take(this.v);
      }
      this.#tulis('net', { code: link.code, token: link.token });
      this.homemsg = '';
    } catch (err) {
      const e = err as Error & { gone?: boolean; game?: string };
      // kodenya milik permainan lain: buka halamannya
      if (e.game) {
        location.href = `./${halaman(e.game)}#${normCode(this.kode)}`;
        return;
      }
      if (e.gone) {
        this.#tulis('net', null);
      }
      this.homemsg = window.claude
        ? 'Main bersama aktif sesudah game ini di-hosting di Vercel.'
        : e.message;
      if (e.gone) {
        this.layar('home');
      }
    }
    this.sibuk = false;
  }
  lawanBot() {
    this.#runSolo(
      this.info.Ruang.createRoom({
        cfg: this.cfg,
        name: this.#namaku(),
        av: this.avatar,
        now: Date.now()
      }) as RoomState
    );
    this.solo!.act({ a: 'next' });
  }
  teruskan() {
    const n = this.#baca<{ code: string; token: string } | null>('net', null);
    const s = this.#baca<RoomState | null>('save', null);
    if (n) {
      this.#online('Menyambung…', () => resumeOnline(n.code, n.token, this.#hooks));
    } else if (s) {
      this.#runSolo(s);
      this.solo!.show();
    }
  }
  buatRuang() {
    this.#online('Membuat ruang…', () =>
      createOnline(this.info.id, this.#namaku(), this.avatar, this.cfg, this.#hooks)
    );
  }
  gabung() {
    const code = normCode(this.kode);
    if (code.length !== 5) {
      this.homemsg = 'Kode undangan terdiri dari 5 huruf atau angka.';
      return;
    }
    this.#online('Menyambung…', () =>
      joinOnline(this.info.id, code, this.#namaku(), this.avatar, this.#hooks)
    );
  }
  goHome(msg = '', leave = true) {
    const scene = this.scene!;
    clearTimeout(this.solo?.timer);
    this.suara!.close();
    this.link?.close(leave);
    if (this.link) {
      this.#tulis('net', null);
    }
    this.solo = this.link = null;
    this.v = null;
    this.#kosongkan();
    scene.setPeople(LOCAL.slice(0, 3));
    scene.setArena(this.cfg.arena);
    this.homemsg = msg;
    this.layar('home');
  }
  #kosongkan() {
    const scene = this.scene!;
    this.manual = null;
    this.#lastSeq = -1;
    this.#deadline = 0;
    this.sel = new Set();
    this.hasil = false;
    scene.clearTable();
    scene.setHand([], null, this.sel);
    scene.setTurn(-1);
  }
  keluar() {
    if (this.solo || Date.now() - this.#quitT < 3000) {
      return this.goHome();
    }
    this.#quitT = Date.now();
    this.toast('Tekan Keluar sekali lagi. Tempatmu diganti bot.');
  }
  reset() {
    if (Date.now() - this.#resetT < 3000) {
      this.#resetT = 0;
      this.send({ a: 'reset' });
      return;
    }
    this.#resetT = Date.now();
    this.toast('Tekan Reset sekali lagi. Semua kembali ke lobby dan poin mulai dari nol.', 3000);
  }
  // Main lawan bot: ruang yang sama seperti di server, dijalankan di browser ini.
  #runSolo(room: RoomState) {
    const { Ruang } = this.info;
    const show = () => {
      clearTimeout(solo.timer);
      const now = Date.now();
      this.#tulis('save', room.S.phase === 'over' ? null : room);
      this.#onView(Ruang.view(room, 0, now) as V);
      if (this.solo === solo && room.due) {
        solo.timer = setTimeout(step, Math.max(0, room.due - now));
      }
    };
    const step = () => {
      if (this.solo !== solo) {
        return;
      }
      Ruang.tick(room, Date.now());
      show();
    };
    const solo: Solo = {
      room,
      show,
      act: (m) => {
        const r = Ruang.act(room, 0, m, Date.now()) as { err?: string };
        if (r.err) {
          this.warn(r.err);
        } else {
          show();
        }
      }
    };
    this.solo = solo;
  }
  async send(m: Langkah) {
    if (this.solo) {
      return this.solo.act(m);
    }
    if (!this.link || this.#sending) {
      return;
    }
    this.#sending = true;
    try {
      await this.link.send(m);
    } finally {
      this.#sending = false;
    }
  }

  // ---------- keadaan baru dari ruang ----------
  #onView(state: V) {
    const old = this.v;
    const scene = this.scene!;
    const v = (this.v = state);
    const usai = SELESAI.includes(v.phase);
    scene.setArena(v.cfg.arena || 'pantai');
    if (old?.code && old.host !== v.host && v.phase !== 'lobby') {
      this.toast(
        v.host === v.me
          ? 'Sekarang kamu pemilik ruang.'
          : `Sekarang ${v.seats[v.host].name} pemilik ruang.`,
        3500
      );
    }
    if (v.phase === 'lobby') {
      // ruang direset
      if (old && old.phase !== 'lobby') {
        this.#kosongkan();
      }
      if (this.screen !== 'lobby') {
        this.layar('lobby');
      }
      this.#bicara();
      return;
    }
    if (this.screen !== 'game') {
      this.bukaCfg = false;
      this.layar('game');
    }
    const fresh = v.seq !== this.#lastSeq;
    this.#lastSeq = v.seq;
    this.#deadline = this.adaBatas(v) ? performance.now() + v.wait : 0;
    if (fresh) {
      this.sel = new Set([...this.sel].filter((c) => v.hand.includes(c)));
      if (
        old?.round !== v.round ||
        old.deals !== v.deals ||
        (SELESAI.includes(old.phase) && !usai)
      ) {
        this.sel = new Set();
        this.focus = -1;
        this.manual = null;
        scene.clearTable();
        this.hasil = false;
      }
      this.kabar(old, v);
    }
    this.selalu(old, v);
    this.gambar(fresh);
    this.#bicara();
    if (!usai) {
      this.hasil = false;
    } else if (!this.hasil) {
      setTimeout(() => this.#tampilkanHasil(), 1300);
    }
  }
  protected selalu(_old: V | null, _v: V) {} // seperti kabar(), tapi juga saat nomor urut keadaannya tetap
  #tampilkanHasil() {
    const v = this.v;
    if (!v || !SELESAI.includes(v.phase) || this.hasil) {
      return;
    }
    this.hasil = true;
    if (this.menang()) {
      this.bunyi('win');
    }
  }
  #bicara() {
    const v = this.v!;
    if (!v.code) {
      return;
    }
    if (!this.chat.tampil) {
      this.#obrolan(true);
    }
    this.chat.take(v.chat, v.me);
    this.suara!.take(v);
  }

  // ---------- langkah pemain ----------
  protected pilih(s: Iterable<number>) {
    this.sel = new Set(s);
    this.gambar(false);
  }
  tombol(e: KeyboardEvent) {
    const el = e.target as HTMLElement;
    if (
      el.tagName === 'INPUT' ||
      this.screen !== 'game' ||
      document.querySelector('dialog[open]') ||
      !this.v
    ) {
      return;
    }
    const h = [...this.sorted];
    const n = h.length;
    const f = this.focus;
    if (e.shiftKey && f >= 0 && f < n && /^Arrow(Left|Right)$/.test(e.key)) {
      const to = f + (e.key === 'ArrowRight' ? 1 : -1);
      if (to >= 0 && to < n) {
        h.splice(to, 0, h.splice(f, 1)[0]);
        this.manual = h;
        this.focus = to;
        this.gambar(false);
      }
      return;
    }
    if (e.key === 'ArrowRight') {
      this.focus = (f + 1) % n;
    } else if (e.key === 'ArrowLeft') {
      this.focus = (f - 1 + n) % n;
    } else if (el.tagName === 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) {
      return;
    } else if (e.key === ' ' && f >= 0 && h[f] !== undefined) {
      e.preventDefault();
      return this.tap(h[f]);
    } else if (e.key === 'Enter') {
      return this.mainkan();
    } else {
      this.tombolLain(e);
      return;
    }
    (document.activeElement as HTMLElement | null)?.blur?.();
    this.gambar(false);
  }
}

// Permainan apa pun, untuk komponen bersama yang tidak bergantung pada aturannya.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type SemuaPermainan = Permainan<any, any>;
