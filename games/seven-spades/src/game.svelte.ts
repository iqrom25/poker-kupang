// Pengendali 7 Sekop: status giliran, pilihan kartu, dan apa yang digambar di meja. Masuk ruang, chat, dan pengaturan ada di @dudumain/shared/ui/game-controller.svelte.ts.
import * as E from './engine.js';
import { chooseMove } from './bot.js';
import * as Room from './room.js';
import { cfgText } from './settings.ts';
import { cleanAvatar } from '@dudumain/shared/avatar/avatar.js';
import { GameController } from '@dudumain/shared/ui/game-controller.svelte.ts';
import type { Cfg, AceSide, View } from './types.ts';

const SUIT_ORDER = [1, 0, 3, 2]; // urutan gambar di tangan dan di meja: ♣ ♦ ♠ ♥, supaya merah dan hitam berselang

export class Game extends GameController<Cfg, View> {
  constructor() {
    super({
      id: 'sekop',
      title: '7 Sekop',
      path: '7-sekop',
      storagePrefix: '7sekop.',
      defaultSort: 'suit',
      boardView: true,
      Room,
      cleanCfg: E.cleanCfg
    });
  }

  // ---------- turunan dari keadaan ruang ----------
  awaitingMe = $derived(this.v?.phase === 'play' && this.v.turn === this.v.me);
  scored = $derived(this.v?.cfg.end !== 'endless'); // endless dimainkan tanpa hitung poin
  playable = $derived(this.awaitingMe ? E.playableCards(this.v!, this.v!.hand) : []);
  mustClose = $derived(this.awaitingMe && !this.playable.length); // tidak ada yang bisa turun, jadi harus menutup kartu
  sorted = $derived.by(() => {
    const v = this.v;
    if (!v) {
      return [];
    }
    const m = this.manualOrder(v);
    if (m) {
      return m;
    }
    return [...v.hand].sort(
      this.sortBy === 'rank'
        ? (a, b) => E.cardValue(a) - E.cardValue(b) || a - b
        : (a, b) => SUIT_ORDER[E.suit(a)] - SUIT_ORDER[E.suit(b)] || E.cardValue(a) - E.cardValue(b)
    );
  });
  selected = $derived([...this.sel][0]);
  // A yang bisa ditutup di dua sisi
  choosingSide = $derived(
    this.awaitingMe && this.selected !== undefined && !this.mustClose
      ? E.placements(this.v!.meja, this.selected).length > 1
      : false
  );
  myPenalty = $derived(this.v ? E.totalPenalty(this.v.tutupku, this.v.meja.arah) : 0);
  status = $derived.by((): { text: string; cls: string } => {
    const v = this.v;
    const s = (text: string, cls = '') => ({ text, cls });
    if (!v || v.phase === 'lobby') {
      return s('');
    }
    if (this.notices.warning) {
      return s(this.notices.warning, 'warn');
    }
    if (v.phase !== 'play') {
      return s('Ronde selesai');
    }
    if (!this.awaitingMe) {
      return s(
        v.hand.length
          ? `Giliran ${this.names(v.turn)}`
          : `Kartumu habis. Giliran ${this.names(v.turn)}`
      );
    }
    if (v.pembuka) {
      return s('Giliranmu: buka dengan 7♠', 'mine');
    }
    if (this.choosingSide) {
      return s('Tutup bawah (sesudah 2) atau atas (sesudah K)?', 'mine');
    }
    return this.mustClose
      ? s(
          this.selected === undefined
            ? 'Tidak ada yang bisa turun. Tutup 1 kartu'
            : `Tutup ${E.cardLabel(this.selected)}, nilainya ${E.penalty(this.selected, v.meja.arah)}`,
          'mine'
        )
      : s('Giliranmu: turunkan 1 kartu', 'mine');
  });
  flags = $derived(this.v ? cfgText(this.v.cfg) : '');

  // ---------- keadaan baru dari ruang ----------
  protected announce(old: View | null, v: View) {
    const l = v.last;
    const isNew = l && old && (old.last?.by !== l.by || old.seq !== v.seq) && old.round === v.round;
    if (isNew) {
      this.playSound(l.tutup ? 'skip' : 'card');
      if (l.c !== undefined && E.cardValue(l.c) === E.A) {
        const s = E.SUITS[E.suit(l.c)];
        this.toast(
          `A${s} tutup ${l.sisi}. ${s} selesai${old.meja.arah ? ', sisa kartunya mati.' : `, dan A lain harus tutup ${l.sisi} juga.`}`,
          3400
        );
      }
    }
    if (this.awaitingMe && (old?.turn !== v.me || old?.phase !== 'play' || old.round !== v.round)) {
      this.playSound('turn');
      if (v.pembuka) {
        this.sel = new Set([E.S7]);
      } else if (this.playable.length === 1) {
        this.sel = new Set(this.playable);
      }
    }
    if (!this.awaitingMe) {
      this.sel = new Set();
    }
    if (v.phase !== 'play' && old?.phase === 'play' && v.akhir?.bersih != null) {
      this.toast(`${this.names(v.akhir.bersih)} habis tanpa menutup kartu!`, 2400);
    }
  }
  // Urutan di papan hasil: juara ronde ini, atau poin terbanyak lalu juara 1 terbanyak kalau permainan sudah selesai.
  placings() {
    const v = this.v!;
    return v.phase === 'over'
      ? E.placings(v.scores.map((x, i) => -(x * 1e4 + v.wins[i])))
      : v.akhir!.juara;
  }
  resultOrder() {
    const j = this.placings();
    return [0, 1, 2, 3].sort((a, b) => j[a] - j[b]);
  }
  protected isWinner() {
    return this.placings()[this.v!.me] === 1;
  }
  protected draw(fresh: boolean) {
    const v = this.v;
    const scene = this.scene!;
    if (!v || v.phase === 'lobby') {
      return;
    }
    scene.setPeople([1, 2, 3].map((r) => cleanAvatar(v.seats[(v.me + r) % 4].av)));
    if (fresh) {
      const suits = [0, 1, 2, 3].sort((a, b) => SUIT_ORDER[a] - SUIT_ORDER[b]);
      scene.setBoard(
        suits.map((s) => E.suitCards(v.meja, s)),
        suits.map((s) => E.cardOf(7, s)),
        suits.map((s) => !!v.meja.baris[s]?.as),
        v.tertutup,
        v.last ? v.last.by : -1,
        v.me
      );
    }
    scene.setHand(
      this.sorted,
      this.awaitingMe && !this.mustClose ? new Set(this.playable) : null,
      this.sel,
      this.focus
    );
    scene.setCounts(v.counts, v.me);
    scene.setTurn(v.phase === 'play' ? (v.turn - v.me + 4) % 4 : -1);
  }

  // ---------- langkah pemain ----------
  tap(c: number) {
    const v = this.v;
    if (!v || v.phase !== 'play') {
      return;
    }
    if (this.sel.has(c)) {
      return this.select([]);
    }
    if (this.awaitingMe && !this.mustClose) {
      const r = E.check(v, v.hand, { c });
      if (r.err && !r.choices) {
        return this.warn(r.err);
      }
    }
    this.select([c]);
  }
  playSelected(side?: AceSide) {
    const c = this.selected;
    const v = this.v;
    if (!v || !this.awaitingMe || c === undefined) {
      return;
    }
    if (this.mustClose) {
      this.send({ a: 'tutup', c });
      return;
    }
    const r = E.check(v, v.hand, { c, sisi: side });
    if (r.err) {
      return this.warn(r.err);
    }
    this.send({ a: 'play', c, sisi: side });
  }
  suggest() {
    const v = this.v!;
    if (!this.awaitingMe) {
      return;
    }
    const m = chooseMove({ ...v, tanpa: [[], [], [], []] }, v.hand);
    this.select([m.c]);
    if (this.choosingSide) {
      this.toast(`Saran: tutup A di ${m.sisi}.`);
    }
  }
}
