// Pengendali Poker Kupang: status giliran, pilihan kartu, dan apa yang digambar di meja. Masuk ruang, chat, dan pengaturan ada di @dudumain/shared/ui/game-controller.svelte.ts.
import * as E from './engine.js';
import { chooseMove, chooseGift } from './bot.js';
import * as Room from './room.js';
import { cfgText } from './settings.ts';
import { cleanAvatar } from '@dudumain/shared/avatar/avatar.js';
import { GameController } from '@dudumain/shared/ui/game-controller.svelte.ts';
import type { Cfg, View } from './types.ts';

export const pt = (n: number) => String(n).replace('-', '−'); // poin bisa minus
export const cardsText = (c: number[]) => c.map(E.cardLabel).join(' ');

export class Game extends GameController<Cfg, View> {
  constructor() {
    super({
      id: 'kupang',
      title: 'Poker Kupang',
      path: 'kupang',
      storagePrefix: '',
      Room,
      cleanCfg: E.cleanCfg
    });
  }

  // ---------- turunan dari keadaan ruang ----------
  myTurn = $derived(this.v?.phase === 'play' && this.v.turn === this.v.me);
  myGift = $derived(this.v?.phase === 'gift' && this.v.turn === this.v.me);
  scored = $derived(this.v?.cfg.end !== 'endless'); // endless dimainkan tanpa hitung poin
  playable = $derived.by(() => {
    const v = this.v;
    return this.myTurn
      ? new Set<number>(E.legalPlays(this.#ctx(), v!.hand).flat())
      : this.myGift
        ? new Set<number>(E.giftOptions(v!.hand))
        : null;
  });
  sorted = $derived.by(() => {
    const v = this.v;
    if (!v) {
      return [];
    }
    const m = this.manualOrder(v);
    if (m) {
      return m;
    }
    const suitOrder = (c: number) => (E.isJoker(c) ? 9 : [1, 0, 3, 2][E.suit(c)]);
    return [...v.hand].sort(
      this.sortBy === 'rank'
        ? (a, b) => E.rank(a) - E.rank(b) || a - b
        : (a, b) => suitOrder(a) - suitOrder(b) || E.rank(a) - E.rank(b)
    );
  });
  selectedPlay = $derived.by(() => {
    const c = [...this.sel];
    const v = this.v;
    if (!v || !c.length) {
      return null;
    }
    return (this.myTurn ? E.check(this.#ctx(), v.hand, c) : null)?.play || E.classify(c, v.cfg);
  });
  status = $derived.by((): { text: string; cls: string } => {
    const v = this.v;
    if (!v || v.phase === 'lobby') {
      return { text: '', cls: '' };
    }
    if (this.notices.warning) {
      return { text: this.notices.warning, cls: 'warn' };
    }
    const s = (text: string, cls = '') => ({ text, cls });
    const p = v.pile;
    const need =
      p &&
      (p.rank === 16
        ? 'Joker'
        : p.type === 'single'
          ? E.rankLabel(p.rank) + E.suitsText(p.suits)
          : p.type === 'run'
            ? `seri ${p.len} kartu ${E.suitsText(p.suits)} sampai ${E.rankLabel(p.rank)}`
            : `${E.describe(p)} ${E.rankLabel(p.rank)} ${E.suitsText(p.suits)}`);
    if (v.phase === 'ask') {
      return v.ask
        ? s('Tanpa J, Q, K, joker. Kocok ulang?', 'mine')
        : s('Ada pemain yang boleh minta kocok ulang');
    }
    if (v.phase === 'shown') {
      return s('Kartu akan dikocok ulang');
    }
    if (v.phase === 'discard') {
      return s(`${this.names(v.turn)} memegang 4♣ dan membuka permainan`);
    }
    if (v.phase === 'gift') {
      return this.myGift
        ? s('Pilih kartu yang kamu berikan', 'mine')
        : s('Menunggu pemberian kartu');
    }
    if (v.phase !== 'play') {
      return s('Ronde selesai');
    }
    if (this.myTurn) {
      return s(
        !p
          ? v.opening && v.round === 1
            ? 'Giliranmu: buka dengan 4♣'
            : 'Giliranmu: bebas menurunkan kartu'
          : this.playable!.size
            ? `Giliranmu: lawan ${need}`
            : `Tidak ada yang bisa melawan ${need}${v.cfg.autoSkip ? ', otomatis skip' : ''}`,
        'mine'
      );
    }
    return s(
      v.hand.length
        ? `Giliran ${this.names(v.turn)}${v.passed[v.me] ? ', kamu menunggu meja bersih' : ''}`
        : `Kamu juara ${v.order.indexOf(v.me) + 1}. Giliran ${this.names(v.turn)}`
    );
  });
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
    if (v.phase === 'discard') {
      this.toast(
        'Semua kartu 3 dibuang. ' +
          v.threes
            .map((c, i) => (c.length ? `${this.names(i)}: ${cardsText(c)}` : ''))
            .filter(Boolean)
            .join(', '),
        3100
      );
    }
    if (v.phase === 'gift') {
      this.toast(
        v.me === v.gift.from
          ? 'Kamu juara 4: beri kartu terbesarmu ke ' + this.names(v.gift.to)
          : `${this.names(v.gift.from)} memberi kartu terbesar ke ${v.me === v.gift.to ? 'kamu' : this.names(v.gift.to)}`
      );
    }
    if (old?.phase === 'gift' && v.phase === 'play' && v.giftCard !== null) {
      this.toast(
        v.me === v.gift.to
          ? `Kamu menerima ${E.cardLabel(v.giftCard)}`
          : `Kamu memberi ${E.cardLabel(v.giftCard)}`
      );
    }
    if (v.trick.length && old && JSON.stringify(old.trick) !== JSON.stringify(v.trick)) {
      this.playSound('card');
    }
    if (old && old.order.length < v.order.length && v.phase === 'play') {
      this.toast(`${this.names(v.order.at(-1)!)} juara ${v.order.length}!`);
    }
    if (v.turn === v.me && v.phase === 'play' && (old?.turn !== v.me || old?.phase !== 'play')) {
      this.playSound('turn');
    }
  }
  protected onEveryView(old: View | null, v: View) {
    if (v.ask && !old?.ask) {
      this.playSound('turn');
    }
    if (v.shown && !old?.shown) {
      this.playSound('card');
    }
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
    scene.setHand(this.sorted, this.playable, this.sel, this.focus);
    scene.setCounts(v.counts, v.me);
    scene.setTurn(['play', 'gift'].includes(v.phase) ? (v.turn - v.me + 4) % 4 : -1);
  }

  // ---------- langkah pemain ----------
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
  playSelected() {
    const c = [...this.sel];
    if (!c.length || !this.v) {
      return;
    }
    if (this.myGift) {
      this.send({ a: 'gift', c: c[0] });
      return;
    }
    if (!this.myTurn) {
      return;
    }
    const r = E.check(this.#ctx(), this.v.hand, c);
    if (r.err) {
      return this.warn(r.err);
    }
    this.send({ a: 'play', c });
  }
  skip() {
    if (this.myTurn && this.v!.pile) {
      this.sel = new Set();
      this.playSound('skip');
      this.send({ a: 'pass' });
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
