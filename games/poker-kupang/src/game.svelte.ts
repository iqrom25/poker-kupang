// Pengendali Poker Kupang: status giliran, pilihan kartu, dan apa yang digambar di meja. Masuk ruang, chat, dan pengaturan ada di @dudumain/shared/ui/game-controller.svelte.ts.
import * as E from './engine.js';
import { chooseMove, chooseGift } from './bot.js';
import * as Room from './room.js';
import { cfgText } from './settings.ts';
import { cleanAvatar } from '@dudumain/shared/avatar/avatar.js';
import { GameController } from '@dudumain/shared/ui/game-controller.svelte.ts';
import { say, type Status } from '@dudumain/shared/ui/game-types.ts';
import type { Timer } from '@dudumain/shared/ui/game-types.ts';
import { PreMove } from '@dudumain/shared/ui/pre-move.svelte.ts';
import { prepareError, turnError } from './pre-move.js';
import type { Cfg, Play, PreparedMove, View } from './types.ts';
export { pt } from '@dudumain/shared/ui/setting-options.ts';

export const cardsText = (c: number[]) => c.map(E.cardLabel).join(' ');
const THREES_ON_TABLE_MS = 3500; // sisa waktu fase buang saat kartu 3 mulai dilempar. Sebelumnya kartu masih dibagikan.

// Kartu di meja yang harus dilawan, untuk baris status.
function pileText(p: Play) {
  const suits = E.suitsText(p.suits);
  const top = E.rankLabel(p.rank);
  if (p.rank === 16) {
    return 'Joker';
  }
  if (p.type === 'single') {
    return top + suits;
  }
  return p.type === 'run'
    ? `seri ${p.len} kartu ${suits} sampai ${top}`
    : `${E.describe(p)} ${top} ${suits}`;
}

export class Game extends GameController<Cfg, View> {
  constructor() {
    super({
      id: 'kupang',
      title: 'Poker Kupang',
      path: 'poker-kupang',
      storagePrefix: '',
      Room,
      cleanCfg: E.cleanCfg
    });
  }

  #threesThrown = $state(false); // di fase buang, kartu 3 sudah lepas dari tangan
  #throwTimer?: Timer;
  preMove = new PreMove<PreparedMove>({
    isMyTurn: () => this.myTurn,
    error: (move) => turnError(this.#ctx(), this.v!.hand, move),
    play: (move) => this.#play(move),
    onCancel: (reason) => {
      this.sel = new Set();
      this.playSound('turn');
      this.toast(`Langkah yang disiapkan batal. ${reason}`, 3400);
    }
  });

  // ---------- turunan dari keadaan ruang ----------
  // jumlah kartu tiap kursi; kartu 3 yang sudah dilempar tidak dihitung
  counts = $derived.by(() => {
    const { v } = this;
    if (v?.phase === 'discard' && this.#threesThrown) {
      return v.counts.map((n, seat) => n - v.threes[seat].length);
    }
    return v?.counts ?? [0, 0, 0, 0];
  });
  myTurn = $derived(this.v?.phase === 'play' && this.v.turn === this.v.me);
  myGift = $derived(this.v?.phase === 'gift' && this.v.turn === this.v.me);
  // sedang menunggu giliran, jadi boleh menyiapkan langkah
  canPrepare = $derived(this.v?.phase === 'play' && !this.myTurn && this.v.hand.length > 0);
  canPrepareSkip = $derived(this.canPrepare && !this.v!.passed[this.v!.me]);
  preparedCards = $derived(this.preMove.move?.skip ? [] : (this.preMove.move?.cards ?? []));
  playable = $derived.by(() => {
    const v = this.v;
    if (this.myTurn) {
      return new Set<number>(E.legalPlays(this.#ctx(), v!.hand).flat());
    }
    return this.myGift ? new Set<number>(E.giftOptions(v!.hand)) : null;
  });
  sorted = $derived.by(() => {
    const { v } = this;
    if (!v) {
      return [];
    }
    const order = this.manualOrder(v) ?? this.#autoOrder(v);
    return v.phase === 'discard' && this.#threesThrown
      ? order.filter((c) => E.rank(c) !== 3)
      : order;
  });
  #autoOrder(v: View) {
    const suitOrder = (c: number) => (E.isJoker(c) ? 9 : [1, 0, 3, 2][E.suit(c)]);
    return [...v.hand].sort(
      this.sortBy === 'rank'
        ? (a, b) => E.rank(a) - E.rank(b) || a - b
        : (a, b) => suitOrder(a) - suitOrder(b) || E.rank(a) - E.rank(b)
    );
  }
  selectedPlay = $derived.by(() => {
    const c = [...this.sel];
    const v = this.v;
    if (!v || !c.length) {
      return null;
    }
    return (this.myTurn ? E.check(this.#ctx(), v.hand, c) : null)?.play || E.classify(c, v.cfg);
  });
  status = $derived.by((): Status => {
    const v = this.v;
    if (!v || v.phase === 'lobby') {
      return say('');
    }
    if (this.notices.warning) {
      return say(this.notices.warning, 'warn');
    }
    switch (v.phase) {
      case 'ask':
        return v.ask
          ? say('Tanpa J, Q, K, joker. Kocok ulang?', 'mine')
          : say('Ada pemain yang boleh minta kocok ulang');
      case 'shown':
        return say('Kartu akan dikocok ulang');
      case 'discard':
        return say(`${this.names(v.turn)} memegang 4♣ dan membuka permainan`);
      case 'gift':
        return this.myGift
          ? say('Pilih kartu yang kamu berikan', 'mine')
          : say('Menunggu pemberian kartu');
      case 'play':
        return this.myTurn ? say(this.#myTurnText(v), 'mine') : say(this.#waitingText(v));
      default:
        return say('Ronde selesai');
    }
  });
  #myTurnText(v: View) {
    if (this.preMove.move) {
      return this.#preparedText();
    }
    if (!v.pile) {
      return v.opening && v.round === 1
        ? 'Giliranmu: buka dengan 4♣'
        : 'Giliranmu: bebas menurunkan kartu';
    }
    const need = pileText(v.pile);
    return this.playable!.size
      ? `Giliranmu: lawan ${need}`
      : `Tidak ada yang bisa melawan ${need}${v.cfg.autoSkip ? ', otomatis skip' : ''}`;
  }
  #waitingText(v: View) {
    const turn = `Giliran ${this.names(v.turn)}`;
    if (this.preMove.move) {
      return `${turn}. ${this.#preparedText()}`;
    }
    if (!v.hand.length) {
      return `Kamu juara ${v.order.indexOf(v.me) + 1}. ${turn}`;
    }
    return turn + (v.passed[v.me] ? ', kamu menunggu meja bersih' : '');
  }
  #preparedText() {
    return `${this.preMove.move!.skip ? 'Skip' : cardsText(this.preparedCards)} sudah disiapkan`;
  }
  flags = $derived(this.v ? cfgText(this.v.cfg) : '');

  awaitingMe = $derived(!!this.v?.ask || this.myTurn || this.myGift);

  #ctx() {
    const v = this.v!;
    return {
      cfg: v.cfg,
      pile: v.pile,
      round: v.round,
      opening: v.opening,
      counts: v.counts,
      me: v.me
    };
  }

  // ---------- keadaan baru dari ruang ----------
  protected hasDeadline(v: View) {
    return !!(v.ask || v.limit);
  }
  protected announce(old: View | null, v: View) {
    clearTimeout(this.#throwTimer);
    this.#threesThrown = false;
    if (v.phase === 'discard') {
      const delay = Math.max(0, v.wait - THREES_ON_TABLE_MS);
      this.toast('Semua kartu 3 dibuang', delay);
      this.#throwTimer = setTimeout(() => this.#throwThrees(), delay);
    }
    if (v.phase === 'gift') {
      this.toast(this.#giftText(v));
    }
    if (old?.phase === 'gift' && v.phase === 'play' && v.giftCard !== null) {
      const verb = v.me === v.gift.to ? 'menerima' : 'memberi';
      this.toast(`Kamu ${verb} ${E.cardLabel(v.giftCard)}`);
    }
    if (v.trick.length && old && JSON.stringify(old.trick) !== JSON.stringify(v.trick)) {
      this.playSound('card');
    }
    if (v.phase !== 'play') {
      return;
    }
    if (old && old.order.length < v.order.length) {
      this.toast(`${this.names(v.order.at(-1)!)} juara ${v.order.length}!`);
    }
    const turnStarts = v.turn === v.me && (old?.turn !== v.me || old?.phase !== 'play');
    if (turnStarts && !this.preMove.move) {
      this.playSound('turn');
    }
  }
  // Semua kartu 3 dilempar dari tangan ke meja. Kartunya disapu saat permainan dibuka.
  #throwThrees() {
    const { v, scene } = this;
    if (v?.phase !== 'discard' || !scene) {
      return;
    }
    scene.discard(v.threes, v.me, () => this.playSound('card'));
    this.#threesThrown = true;
    this.draw(false);
  }
  #giftText({ me, gift }: View) {
    if (me === gift.from) {
      return 'Kamu juara 4: beri kartu terbesarmu ke ' + this.names(gift.to);
    }
    const to = me === gift.to ? 'kamu' : this.names(gift.to);
    return `${this.names(gift.from)} memberi kartu terbesar ke ${to}`;
  }
  protected onEveryView(old: View | null, v: View) {
    if (v.ask && !old?.ask) {
      this.playSound('turn');
    }
    if (v.shown && !old?.shown) {
      this.playSound('card');
    }
    // sudah skip, misalnya karena kehabisan waktu selagi sambungan putus: langkahnya tidak terbawa ke putaran berikutnya
    if (v.passed[v.me] && !old?.passed[v.me]) {
      this.preMove.clear();
    }
    this.preMove.take(old, v);
  }
  resultOrder() {
    const v = this.v!;
    return v.phase === 'over'
      ? [0, 1, 2, 3].sort((a, b) => v.scores[b] - v.scores[a] || v.wins[b] - v.wins[a])
      : v.order;
  }
  protected isWinner() {
    return this.resultOrder()[0] === this.v!.me;
  }
  protected draw(fresh: boolean) {
    const v = this.v;
    const scene = this.scene!;
    if (!v || v.phase === 'lobby') {
      return;
    }
    scene.setPeople([1, 2, 3].map((r) => cleanAvatar(v.seats[(v.me + r) % 4].av)));
    if (fresh) {
      scene.setTrick(v.trick, v.seq, v.me);
    }
    scene.setHand(this.sorted, this.playable, this.sel, this.focus, new Set(this.preparedCards));
    scene.setCounts(this.counts, v.me);
    scene.setTurn(['play', 'gift'].includes(v.phase) ? (v.turn - v.me + 4) % 4 : -1);
  }

  // ---------- langkah pemain ----------
  // Pilihan berubah berarti langkah yang disiapkan batal.
  protected select(cards: Iterable<number>) {
    this.preMove.clear();
    super.select(cards);
  }
  #play(move: PreparedMove) {
    if (!move.skip) {
      this.send({ a: 'play', c: move.cards });
      return;
    }
    this.sel = new Set();
    this.playSound('skip');
    this.send({ a: 'pass' });
  }
  #prepare(cards: number[]) {
    const v = this.v!;
    const err = prepareError({ ...this.#ctx(), passed: v.passed }, v.hand, cards);
    if (err) {
      return this.warn(err);
    }
    this.preMove.set({ cards });
    this.draw(false);
  }
  tap(c: number) {
    const v = this.v;
    if (!v || v.phase === 'lobby') {
      return;
    }
    if (this.myGift) {
      return this.playable!.has(c) ? this.select([c]) : this.warn('Itu bukan kartu terbesarmu.');
    }
    const sel = new Set(this.sel);
    if (sel.delete(c)) {
      return this.select(sel);
    }
    // joker hanya kalah oleh 4 daun: sekali ketuk, keempatnya terpilih
    const single = v.pile?.type === 'single' && this.myTurn;
    const four = single && v.pile!.rank === 16 && this.playable!.has(c);
    if (single) {
      sel.clear();
    }
    for (const k of four ? v.hand.filter((k) => E.rank(k) === E.rank(c)) : [c]) {
      sel.add(k);
    }
    this.select(sel);
  }
  // Tombol utama, atau Enter: menurunkan kartu, menyiapkannya sebelum giliran, atau membatalkan yang sudah disiapkan.
  playSelected() {
    if (this.preparedCards.length) {
      return this.select([]);
    }
    const c = [...this.sel];
    if (!c.length || !this.v) {
      return;
    }
    if (this.myGift) {
      this.send({ a: 'gift', c: c[0] });
      return;
    }
    if (this.canPrepare) {
      return this.#prepare(c);
    }
    if (!this.myTurn) {
      return;
    }
    const r = E.check(this.#ctx(), this.v.hand, c);
    if (r.err) {
      return this.warn(r.err);
    }
    this.#play({ cards: c });
  }
  skip() {
    if (this.preMove.move?.skip) {
      return this.select([]);
    }
    if (this.canPrepareSkip) {
      this.select([]);
      this.preMove.set({ skip: true });
      return;
    }
    if (this.myTurn && this.v!.pile) {
      this.preMove.clear();
      this.#play({ skip: true });
    }
  }
  suggest() {
    const v = this.v!;
    if (this.myGift) {
      return this.select([chooseGift(v.hand, v.cfg)]);
    }
    if (!this.myTurn) {
      return;
    }
    const m = chooseMove(this.#ctx(), v.hand);
    if (!m) {
      return this.warn(this.playable!.size ? 'Saran: skip dulu, simpan kartumu.' : 'Saran: skip.');
    }
    this.select(m);
  }
  protected onOtherKey(e: KeyboardEvent) {
    if (e.key.toLowerCase() !== 's') {
      return false;
    }
    this.skip();
    return true;
  }
}
