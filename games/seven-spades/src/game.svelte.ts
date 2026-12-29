// Pengendali 7 Sekop: status giliran, pilihan kartu, dan apa yang digambar di meja. Masuk ruang, chat, dan pengaturan ada di @dudumain/shared/ui/game-controller.svelte.ts.
import * as E from './engine.js';
import { chooseMove } from './bot.js';
import * as Room from './room.js';
import { cfgText } from './settings.ts';
import { cleanAvatar } from '@dudumain/shared/avatar/avatar.js';
import { GameController } from '@dudumain/shared/ui/game-controller.svelte.ts';
import { say, type Status } from '@dudumain/shared/ui/game-types.ts';
import type { Cfg, AceSide, View } from './types.ts';

const SUIT_ORDER = [1, 0, 3, 2]; // urutan gambar di tangan dan di meja: ♣ ♦ ♠ ♥, supaya merah dan hitam berselang

// Pesan saat A turun. followed = arah A sudah ditentukan A lain sebelumnya.
function aceText(card: number, side: AceSide, followed: boolean) {
  const sideName = E.SIDE_NAMES[side];
  const s = E.SUITS[E.suit(card)];
  const rest = followed ? ', sisa kartunya mati.' : `, dan A lain harus tutup ${sideName} juga.`;
  return `A${s} tutup ${sideName}. ${s} selesai${rest}`;
}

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
      ? E.placements(this.v!.board, this.selected).length > 1
      : false
  );
  myPenalty = $derived(this.v ? E.totalPenalty(this.v.myClosed, this.v.board.aceSide) : 0);
  status = $derived.by((): Status => {
    const v = this.v;
    if (!v || v.phase === 'lobby') {
      return say('');
    }
    if (this.notices.warning) {
      return say(this.notices.warning, 'warn');
    }
    if (v.phase !== 'play') {
      return say('Ronde selesai');
    }
    if (!this.awaitingMe) {
      return say(
        v.hand.length
          ? `Giliran ${this.names(v.turn)}`
          : `Kartumu habis. Giliran ${this.names(v.turn)}`
      );
    }
    if (v.opening) {
      return say('Giliranmu: buka dengan 7♠', 'mine');
    }
    if (this.choosingSide) {
      return say('Tutup bawah (sesudah 2) atau atas (sesudah K)?', 'mine');
    }
    return this.mustClose
      ? say(
          this.selected === undefined
            ? 'Tidak ada yang bisa turun. Tutup 1 kartu'
            : `Tutup ${E.cardLabel(this.selected)}, nilainya ${E.penalty(this.selected, v.board.aceSide)}`,
          'mine'
        )
      : say('Giliranmu: turunkan 1 kartu', 'mine');
  });
  flags = $derived(this.v ? cfgText(this.v.cfg) : '');

  // ---------- keadaan baru dari ruang ----------
  protected announce(old: View | null, v: View) {
    const move = v.last;
    const sameRound = old?.round === v.round;
    if (move && sameRound && (old.last?.by !== move.by || old.seq !== v.seq)) {
      this.playSound(move.closed ? 'skip' : 'card');
      if (move.c !== undefined && E.cardValue(move.c) === E.A) {
        this.toast(aceText(move.c, move.side!, !!old.board.aceSide), 3400);
      }
    }
    if (!this.awaitingMe) {
      this.sel = new Set();
    } else if (old?.turn !== v.me || old.phase !== 'play' || !sameRound) {
      this.playSound('turn');
      this.#preselect(v);
    }
    if (v.phase !== 'play' && old?.phase === 'play' && v.result?.cleanSeat != null) {
      this.toast(`${this.names(v.result.cleanSeat)} habis tanpa menutup kartu!`, 2400);
    }
  }
  // Kartu yang pasti dimainkan langsung terpilih.
  #preselect(v: View) {
    if (v.opening) {
      this.sel = new Set([E.S7]);
    } else if (this.playable.length === 1) {
      this.sel = new Set(this.playable);
    }
  }
  // Urutan di papan hasil: juara ronde ini, atau poin terbanyak lalu juara 1 terbanyak kalau permainan sudah selesai.
  placings() {
    const v = this.v!;
    return v.phase === 'over'
      ? E.placings(v.scores.map((x, i) => -(x * 1e4 + v.wins[i])))
      : v.result!.places;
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
        suits.map((s) => E.suitCards(v.board, s)),
        suits.map((s) => E.cardOf(7, s)),
        suits.map((s) => !!v.board.rows[s]?.ace),
        v.closedCounts,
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
      this.send({ a: 'close', c });
      return;
    }
    const r = E.check(v, v.hand, { c, side });
    if (r.err) {
      return this.warn(r.err);
    }
    this.send({ a: 'play', c, side });
  }
  suggest() {
    const v = this.v!;
    if (!this.awaitingMe) {
      return;
    }
    const m = chooseMove({ ...v, missing: [[], [], [], []] }, v.hand);
    this.select([m.c]);
    if (this.choosingSide) {
      this.toast(`Saran: tutup A di ${E.SIDE_NAMES[m.side as AceSide]}.`);
    }
  }
}
