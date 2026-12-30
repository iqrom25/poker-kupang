// Pengendali TJ: status giliran, pilihan kartu, dan apa yang digambar di meja. Masuk ruang, chat, dan pengaturan ada di @dudumain/shared/ui/game-controller.svelte.ts.
import * as E from './engine.js';
import { chooseMove } from './bot.js';
import * as Room from './room.js';
import { cfgText } from './settings.ts';
import { cleanAvatar } from '@dudumain/shared/avatar/avatar.js';
import { GameController } from '@dudumain/shared/ui/game-controller.svelte.ts';
import { say, type Status } from '@dudumain/shared/ui/game-types.ts';
import type { Cfg, Source, View } from './types.ts';

const SUIT_ORDER = [1, 0, 3, 2]; // ♣ ♦ ♠ ♥, supaya merah dan hitam berselang
const PEEK_SECONDS = 5; // ruang memberi sedikit lebih lama, untuk waktu kartu dibagikan
const ROUND_END_TEXT = {
  complete: 'berhasil menyusun 7 kartu!',
  dealt: 'langsung jadi dari kartu awal!'
};

export class Game extends GameController<Cfg, View> {
  constructor() {
    super({
      id: 'tj',
      title: 'TJ',
      path: 'tj',
      storagePrefix: 'tj.',
      defaultSort: 'rank',
      rankSortName: 'kombinasi',
      boardView: true,
      smallHand: true,
      Room,
      cleanCfg: E.cleanCfg
    });
  }

  // ---------- turunan dari keadaan ruang ----------
  awaitingMe = $derived(this.v?.phase === 'play' && this.v.turn === this.v.me);
  mustDraw = $derived(this.awaitingMe && this.v!.step === 'draw');
  mustDiscard = $derived(this.awaitingMe && this.v!.step === 'discard');
  jokerHidden = $derived(this.v?.phase === 'play' && this.v.open === null); // jokernya sudah ditutup dan harus dihafal
  // Hitungan 5 sampai 1 di tengah layar saat jokernya harus dihafal, atau 0 kalau tidak tampil.
  peekCount = $derived.by(() => {
    const seconds = this.v?.phase === 'peek' ? (this.secondsLeft ?? 0) : 0;
    return seconds <= PEEK_SECONDS ? seconds : 0;
  });
  offer = $derived(this.mustDraw ? E.offeredCard(this.v!) : undefined); // buangan yang boleh kuambil
  jokers = $derived(this.v && this.v.phase !== 'lobby' ? E.jokersOf(this.v.open) : []);
  sorted = $derived.by(() => {
    const v = this.v;
    if (!v || v.phase === 'lobby') {
      return [];
    }
    return this.manualOrder(v) ?? this.#automaticOrder(v);
  });
  selected = $derived([...this.sel][0]);
  // Nilai kartuku yang belum masuk kombinasi. Kartu yang sedang dipilih untuk dibuang tidak dihitung.
  myPenalty = $derived.by(() => {
    const v = this.v;
    if (!v || v.phase === 'lobby') {
      return 0;
    }
    const kept = this.mustDiscard ? v.hand.filter((c) => c !== this.selected) : v.hand;
    return E.arrange(kept, v.open).total;
  });
  winning = $derived(
    this.mustDiscard && !this.jokerHidden && this.selected !== undefined && this.myPenalty === 0
  );
  status = $derived.by((): Status => {
    const v = this.v;
    if (!v || v.phase === 'lobby') {
      return say('');
    }
    if (this.notices.warning) {
      return say(this.notices.warning, 'warn');
    }
    if (v.phase === 'peek') {
      return say('Joker sedang dibuka');
    }
    if (v.phase !== 'play') {
      return say('Ronde selesai');
    }
    if (!this.awaitingMe) {
      return say(`Giliran ${this.names(v.turn)}`);
    }
    if (this.mustDraw) {
      return say(
        this.offer === undefined ? 'Giliranmu: ambil 1 kartu' : 'Giliranmu: ambil dari mana?',
        'mine'
      );
    }
    if (this.winning) {
      return say('7 kartumu jadi semua!', 'mine');
    }
    return say(`Dapat ${E.cardLabel(v.drawn!.c)}. Buang 1 kartu`, 'mine');
  });
  flags = $derived(this.v ? cfgText(this.v.cfg) : '');

  // Kombinasi yang sudah jadi di kiri dan joker lepas di kanan, atau semua kartu berjajar per gambar.
  #automaticOrder(v: View) {
    const bySuit = (a: number, b: number) =>
      +E.isJoker(a, v.open) - +E.isJoker(b, v.open) ||
      SUIT_ORDER[E.suit(a)] - SUIT_ORDER[E.suit(b)] ||
      E.byValue(a, b);
    if (this.sortBy !== 'rank') {
      return [...v.hand].sort(bySuit);
    }
    const { melds, rest } = E.arrange(v.hand, v.open);
    return [...melds.flatMap((m) => m.cards), ...rest.sort(bySuit)];
  }

  // ---------- keadaan baru dari ruang ----------
  protected hasDeadline(v: View) {
    return v.phase === 'peek' || super.hasDeadline(v);
  }
  protected announce(old: View | null, v: View) {
    const sameRound = old?.round === v.round;
    if (v.last && sameRound) {
      this.playSound('card');
    }
    if (!this.awaitingMe) {
      this.sel = new Set();
    } else if (this.mustDraw && (old?.turn !== v.me || old.phase !== 'play' || !sameRound)) {
      this.playSound('turn');
    }
    if (v.result && v.result.reason !== 'stock' && old?.phase !== v.phase) {
      const winners = v.result.places.flatMap((p, i) => (p === 1 ? [this.names(i)] : []));
      this.toast(`${winners.join(' dan ')} ${ROUND_END_TEXT[v.result.reason]}`, 2400);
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
    const places = this.placings();
    return [0, 1, 2, 3].sort((a, b) => places[a] - places[b]);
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
      scene.setDrawTable({
        stock: v.stockCount,
        open: v.open,
        discards: v.discards,
        by: v.last?.by ?? -1,
        me: v.me
      });
    }
    scene.setOffers({ stock: this.mustDraw, discard: this.offer !== undefined });
    scene.setHand(
      this.sorted,
      this.mustDiscard ? new Set(E.discardable(v, v.hand)) : null,
      this.sel,
      this.focus,
      new Set(this.jokers)
    );
    scene.setCounts(v.counts, v.me);
    scene.setTurn(v.phase === 'play' ? (v.turn - v.me + 4) % 4 : -1);
  }

  // ---------- langkah pemain ----------
  take(from: Source) {
    if (this.mustDraw) {
      this.send({ a: 'draw', from });
    }
  }
  protected tapTable(from: Source) {
    this.take(from);
  }
  tap(c: number) {
    const v = this.v;
    if (!v || v.phase !== 'play') {
      return;
    }
    if (this.sel.has(c)) {
      return this.select([]);
    }
    if (this.mustDraw) {
      return this.warn('Ambil 1 kartu dulu.');
    }
    const err = this.mustDiscard && E.discardError(v, v.hand, c);
    if (err) {
      return this.warn(err);
    }
    this.select([c]);
  }
  // Tombol Buang, atau Enter. Saat harus mengambil, Enter mengambil dari tumpukan.
  playSelected() {
    if (this.mustDraw) {
      return this.take('stock');
    }
    if (this.mustDiscard && this.selected !== undefined) {
      this.send({ a: 'discard', c: this.selected });
    }
  }
  protected onOtherKey(e: KeyboardEvent) {
    if (e.key.toLowerCase() !== 'b' || this.offer === undefined) {
      return false;
    }
    this.take('discard');
    return true;
  }
  suggest() {
    const v = this.v!;
    if (!this.awaitingMe) {
      return;
    }
    const move = chooseMove({ ...v, known: [[], [], [], []] }, v.hand);
    if ('c' in move) {
      this.select([move.c]);
      return;
    }
    this.toast(
      move.from === 'stock'
        ? 'Saran: ambil dari tumpukan.'
        : `Saran: ambil ${E.cardLabel(this.offer)} dari buangan.`
    );
  }
}
