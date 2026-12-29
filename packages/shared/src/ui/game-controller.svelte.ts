// Pengendali dasar untuk semua permainan: masuk dan keluar ruang (lawan bot atau main bersama), adegan 3D, pengaturan, dan pesan singkat.
// Tiap permainan menurunkan kelas ini dan mengisi bagian yang khusus: aturan, urutan kartu, status giliran, dan apa yang digambar di meja.
import { createOnline, joinOnline, resumeOnline, normCode } from '../client/net.js';
import { pagePath } from '../client/pages.js';
import { LOCAL, cleanAvatar } from '../avatar/avatar.js';
import { cleanName } from '../room/room.js';
import { storage } from '../client/storage.ts';
import { sfx, type SoundName } from '../audio/sfx.ts';
import { ChatState } from './chat-state.svelte.ts';
import { Notices } from './notices.svelte.ts';
import { SoloRoom } from './solo-room.ts';
import { placeTags } from './name-tags.ts';
import { readKey } from './hand-keys.ts';
import type {
  Status,
  BaseCfg,
  BaseView,
  Info,
  Link,
  Move,
  RoomState,
  Scene,
  Timer
} from './game-types.ts';
import { VoiceState } from './voice-state.svelte.ts';

const FINISHED_PHASES = ['end', 'over'];
const RESULT_DELAY_MS = 1300; // jeda supaya kartu terakhir sempat terlihat

export abstract class GameController<
  C extends BaseCfg = BaseCfg,
  V extends BaseView<C> = BaseView<C>
> {
  screen = $state<'load' | 'home' | 'lobby' | 'game'>('load');
  unsupported = $state(false); // perangkat tidak bisa menampilkan 3D
  v = $state.raw<V | null>(null);
  cfg = $state.raw<C>(null as unknown as C);
  playerName = $state('');
  inviteCode = $state('');
  avatar = $state.raw<number[]>(cleanAvatar(null));
  sortBy = $state('rank');
  sound = $state(true);
  sel = $state.raw(new Set<number>()); // kartu yang dipilih
  manual = $state.raw<number[] | null>(null); // susunan kartu hasil geser sendiri; null = ikut urutan otomatis
  homemsg = $state('');
  resumeLabel = $state(''); // tulisan tombol untuk meneruskan permainan
  busy = $state(false);
  secondsLeft = $state<number | null>(null);
  resultOpen = $state(false);
  settingsOpen = $state(false);
  avatarOpen = $state(false);
  rulesOpen = $state(false);
  scene = $state.raw<Scene | null>(null);
  notices = new Notices();
  chat: ChatState;
  voice = $state.raw<VoiceState | null>(null);
  // papan nama dan balon chat, digeser mengikuti pemain di adegan 3D
  tags: HTMLElement[] = [];
  bubbles: HTMLElement[] = [];

  protected solo: SoloRoom | null = null;
  protected link: Link | null = null;
  protected focus = -1;
  #lastSeq = -1;
  #deadline = 0;
  #sending = false;
  #arenaT?: Timer;
  #quitT = 0;
  #resetT = 0;

  constructor(public info: Info) {
    this.cfg = info.cleanCfg({}) as C;
    this.chat = new ChatState(
      (m) => this.link!.send(m),
      () => this.screen === 'game' && !this.resultOpen,
      () => this.playSound('chat')
    );
  }

  // ---------- diisi tiap permainan ----------
  abstract readonly sorted: number[]; // kartuku, sudah diurutkan
  abstract readonly flags: string; // ringkasan pengaturan ruang
  abstract readonly status: Status;
  abstract readonly awaitingMe: boolean; // permainan menunggu langkahku
  protected abstract draw(fresh: boolean): void; // memperbarui adegan 3D. Tampilan HTML mengikuti sendiri dari keadaan di atas.
  protected abstract announce(old: V | null, v: V): void; // keadaan berubah: bunyi dan pesan singkat
  protected abstract isWinner(): boolean; // aku pemenang di papan hasil
  abstract tap(c: number): void;
  abstract playSelected(): void;
  protected onOtherKey(_e: KeyboardEvent): boolean {
    return false;
  }

  // ---------- turunan dari keadaan ruang ----------
  isHost = $derived(!!this.v && this.v.host === this.v.me);
  finished = $derived(!!this.v && FINISHED_PHASES.includes(this.v.phase)); // ronde atau permainan selesai
  scored = $derived(this.v?.cfg.end !== 'endless'); // endless dimainkan tanpa hitung poin
  sortLabel = $derived.by(() => {
    if (this.manual) {
      return 'Urut: bebas';
    }
    return this.sortBy === 'rank' ? 'Urut: nilai' : 'Urut: gambar';
  });
  names(i: number) {
    return i === this.v!.me ? 'Kamu' : this.v!.seats[i].name;
  }
  // Susunan hasil geser sendiri, atau null kalau memakai urutan otomatis.
  protected manualOrder(v: V) {
    const m = this.manual;
    return m && [...m.filter((c) => v.hand.includes(c)), ...v.hand.filter((c) => !m.includes(c))];
  }

  // ---------- mulai ----------
  #read<T>(k: string, d: T) {
    return storage.get<T>(this.info.storagePrefix + k, d);
  }
  #write(k: string, v: unknown) {
    storage.set(this.info.storagePrefix + k, v);
  }
  // Dipanggil sekali di browser, sesudah halaman tampil. Nama, avatar, dan bunyi dipakai bersama oleh semua permainan.
  async start(canvas: HTMLCanvasElement) {
    this.cfg = this.info.cleanCfg(this.#read('cfg', {})) as C;
    this.sortBy = this.#read('sort', this.info.defaultSort ?? 'rank');
    this.sound = storage.get('sound', true);
    this.avatar = cleanAvatar(storage.get('avatar', null));
    this.playerName = storage.get('name', '');
    const hash = normCode(location.hash.slice(1));
    if (hash.length === 5) {
      this.inviteCode = hash;
    }
    this.voice = new VoiceState({
      send: (m) => (this.link ? this.link.send(m) : false),
      servers: () => this.link!.ice(),
      toast: (t, ms) => this.toast(t, ms),
      nameOf: (s) => this.v?.seats[s]?.name
    });
    setInterval(() => this.#countdown(), 200);
    try {
      const { createScene } = await import('../scene/scene.js');
      this.scene = await createScene(canvas, {
        onTap: (c: number) => this.tap(c),
        arena: this.cfg.arena,
        boardView: !!this.info.boardView,
        quality: storage.get('gfx', undefined),
        onReorder: (h: number[]) => {
          this.manual = h;
          this.draw(false);
        }
      });
      this.scene.onFrame((pos: (r: number) => [number, number], narrow: boolean, W: number) => {
        if (this.screen === 'game') {
          placeTags(this.tags, this.bubbles, pos, narrow, W);
        }
      });
      this.scene.start();
      this.showScreen('home');
    } catch (e) {
      console.error(e);
      this.unsupported = true;
    }
    if (window.PK_TEST) {
      window.pk = this; // untuk mencoba-coba dari konsol browser
    }
  }
  portraits = (list: number[][], view?: string): string[] =>
    this.scene
      ? this.scene.portraits(
          list.map((a) => cleanAvatar(a)),
          view
        )
      : [];
  playSound(kind: SoundName) {
    if (this.sound) {
      sfx(kind);
    }
  }

  showScreen(s: 'home' | 'lobby' | 'game') {
    this.screen = s;
    this.scene!.setMenu(s !== 'game');
    if (s !== 'home') {
      return;
    }
    this.#showSocial(false);
    this.resumeLabel = this.#resumeText();
  }
  #resumeText() {
    const room = this.#read<{ code: string } | null>('net', null);
    if (room) {
      return `Kembali ke ruang ${room.code}`;
    }
    return this.#read('save', null) ? 'Lanjutkan permainan' : '';
  }
  #showSocial(on: boolean) {
    this.chat.show(on);
    if (this.voice) {
      this.voice.active = on;
    }
  }
  // ---------- pesan singkat dan hitung mundur ----------
  toast(text: string, ms?: number) {
    this.notices.toast(text, ms);
  }
  warn(text: string) {
    this.notices.warn(text);
  }
  // Merah dan berbunyi di 5 detik terakhir giliran sendiri.
  #countdown() {
    const n =
      this.v && this.#deadline
        ? Math.max(0, Math.ceil((this.#deadline - performance.now()) / 1000))
        : null;
    if (n === this.secondsLeft) {
      return;
    }
    this.secondsLeft = n;
    if (n !== null && n > 0 && n <= 5 && this.awaitingMe) {
      this.playSound('tick');
    }
  }
  // hitung mundur ditampilkan
  protected hasDeadline(v: V): boolean {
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
    this.#write('cfg', this.cfg);
  }
  sendCfg() {
    if (this.v?.phase === 'lobby' && this.isHost) {
      this.link?.send({ a: 'cfg', cfg: this.cfg });
    }
  }
  // pemilik baru melanjutkan pengaturan ruang, bukan pengaturannya sendiri
  editRoomSettings() {
    this.cfg = this.info.cleanCfg(this.v!.cfg) as C;
    this.settingsOpen = true;
  }
  setAvatar(a: number[]) {
    this.avatar = cleanAvatar(a);
    storage.set('avatar', this.avatar);
  }
  sendAvatar() {
    this.link?.send({ a: 'avatar', av: this.avatar });
  }
  toggleSound() {
    this.sound = !this.sound;
    storage.set('sound', this.sound);
  }
  toggleSort() {
    if (this.manual) {
      this.manual = null;
    } else {
      this.sortBy = this.sortBy === 'rank' ? 'suit' : 'rank';
    }
    this.#write('sort', this.sortBy);
    this.draw(false);
  }

  // ---------- masuk dan keluar ruang ----------
  #myName() {
    const n = cleanName(this.playerName || 'Kamu');
    if (this.playerName) {
      storage.set('name', n);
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
    this.busy = true;
    this.homemsg = text;
    try {
      const link = (this.link = (await f()) as Link);
      link.fast = () => this.voice!.connection.linking;
      if (this.v) {
        this.voice!.take(this.v);
      }
      this.#write('net', { code: link.code, token: link.token });
      this.homemsg = '';
    } catch (err) {
      const e = err as Error & { gone?: boolean; game?: string };
      // kodenya milik permainan lain: buka halamannya
      if (e.game) {
        location.href = `./${pagePath(e.game)}#${normCode(this.inviteCode)}`;
        return;
      }
      if (e.gone) {
        this.#write('net', null);
      }
      this.homemsg = window.claude
        ? 'Main bersama aktif sesudah game ini di-hosting di Vercel.'
        : e.message;
      if (e.gone) {
        this.showScreen('home');
      }
    }
    this.busy = false;
  }
  playBots() {
    const room = this.info.Room.createRoom({
      cfg: this.cfg,
      name: this.#myName(),
      av: this.avatar,
      now: Date.now()
    });
    this.#startSolo(room as RoomState).act({ a: 'next' });
  }
  resume() {
    const n = this.#read<{ code: string; token: string } | null>('net', null);
    const s = this.#read<RoomState | null>('save', null);
    if (n) {
      this.#online('Menyambung…', () => resumeOnline(n.code, n.token, this.#hooks));
    } else if (s) {
      this.#startSolo(s).show();
    }
  }
  createRoom() {
    this.#online('Membuat ruang…', () =>
      createOnline(this.info.id, this.#myName(), this.avatar, this.cfg, this.#hooks)
    );
  }
  join() {
    const code = normCode(this.inviteCode);
    if (code.length !== 5) {
      this.homemsg = 'Kode undangan terdiri dari 5 huruf atau angka.';
      return;
    }
    this.#online('Menyambung…', () =>
      joinOnline(this.info.id, code, this.#myName(), this.avatar, this.#hooks)
    );
  }
  goHome(msg = '', leave = true) {
    const scene = this.scene!;
    this.solo?.stop();
    this.voice!.close();
    this.link?.close(leave);
    if (this.link) {
      this.#write('net', null);
    }
    this.solo = this.link = null;
    this.v = null;
    this.#clearRound();
    scene.setPeople(LOCAL.slice(0, 3));
    scene.setArena(this.cfg.arena);
    this.homemsg = msg;
    this.showScreen('home');
  }
  #clearRound() {
    const scene = this.scene!;
    this.manual = null;
    this.#lastSeq = -1;
    this.#deadline = 0;
    this.sel = new Set();
    this.resultOpen = false;
    scene.clearTable();
    scene.setHand([], null, this.sel);
    scene.setTurn(-1);
  }
  quit() {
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
  #startSolo(room: RoomState) {
    this.solo = new SoloRoom({
      Room: this.info.Room,
      room,
      save: (saved) => this.#write('save', saved),
      onView: (v) => this.#onView(v as V),
      onError: (text) => this.warn(text)
    });
    return this.solo;
  }
  async send(m: Move) {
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
  #onView(v: V) {
    const old = this.v;
    this.v = v;
    this.scene!.setArena(v.cfg.arena || 'pantai');
    if (v.phase === 'lobby') {
      this.#enterLobby(old);
    } else {
      this.#updateTable(old, v);
    }
    this.#takeSocial();
  }
  #enterLobby(old: V | null) {
    // ruang direset
    if (old && old.phase !== 'lobby') {
      this.#clearRound();
    }
    if (this.screen !== 'lobby') {
      this.showScreen('lobby');
    }
  }
  #updateTable(old: V | null, v: V) {
    if (old?.code && old.host !== v.host) {
      const host = v.host === v.me ? 'kamu' : v.seats[v.host].name;
      this.toast(`Sekarang ${host} pemilik ruang.`, 3500);
    }
    if (this.screen !== 'game') {
      this.settingsOpen = false;
      this.showScreen('game');
    }
    const fresh = v.seq !== this.#lastSeq;
    this.#lastSeq = v.seq;
    this.#deadline = this.hasDeadline(v) ? performance.now() + v.wait : 0;
    if (fresh) {
      this.sel = new Set([...this.sel].filter((c) => v.hand.includes(c)));
      if (this.#isNewDeal(old, v)) {
        this.#prepareDeal();
      }
      this.announce(old, v);
    }
    this.onEveryView(old, v);
    this.draw(fresh);
    if (!this.finished) {
      this.resultOpen = false;
    } else if (!this.resultOpen) {
      setTimeout(() => this.#showResult(), RESULT_DELAY_MS);
    }
  }
  #isNewDeal(old: V | null, v: V) {
    return (
      old?.round !== v.round ||
      old.deals !== v.deals ||
      (FINISHED_PHASES.includes(old.phase) && !this.finished)
    );
  }
  #prepareDeal() {
    this.sel = new Set();
    this.focus = -1;
    this.manual = null;
    this.resultOpen = false;
    this.scene!.clearTable();
  }
  protected onEveryView(_old: V | null, _v: V) {} // seperti announce(), tapi juga saat nomor urut keadaannya tetap
  #showResult() {
    if (!this.finished || this.resultOpen) {
      return;
    }
    this.resultOpen = true;
    if (this.isWinner()) {
      this.playSound('win');
    }
  }
  #takeSocial() {
    const v = this.v!;
    if (!v.code) {
      return;
    }
    if (!this.chat.visible) {
      this.#showSocial(true);
    }
    this.chat.take(v.chat, v.me);
    this.voice!.take(v);
  }

  // ---------- langkah pemain ----------
  protected select(s: Iterable<number>) {
    this.sel = new Set(s);
    this.draw(false);
  }
  onKey(e: KeyboardEvent) {
    const el = e.target as HTMLElement;
    if (
      el.tagName === 'INPUT' ||
      this.screen !== 'game' ||
      document.querySelector('dialog[open]') ||
      !this.v
    ) {
      return;
    }
    const step = readKey(e, this.sorted, this.focus);
    switch (step.kind) {
      case 'other':
        this.onOtherKey(e);
        return;
      case 'tap':
        e.preventDefault();
        return this.tap(step.card);
      case 'play':
        return this.playSelected();
      case 'move':
        this.manual = step.cards;
        this.focus = step.focus;
        return this.draw(false);
      case 'focus':
        this.focus = step.focus;
        (document.activeElement as HTMLElement | null)?.blur?.();
        this.draw(false);
    }
  }
}

// Permainan apa pun, untuk komponen bersama yang tidak bergantung pada aturannya.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyGameController = GameController<any, any>;
