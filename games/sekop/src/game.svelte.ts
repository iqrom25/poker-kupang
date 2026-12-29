// Pengendali 7 Sekop: status giliran, pilihan kartu, dan apa yang digambar di meja. Masuk ruang, chat, dan pengaturan ada di @dudumain/bersama/ui/permainan.svelte.ts.
import * as E from './engine.js';
import { chooseMove } from './bot.js';
import * as Ruang from './room.js';
import { cfgText } from './pengaturan.ts';
import { cleanAvatar } from '@dudumain/bersama/avatar.js';
import { Permainan } from '@dudumain/bersama/ui/permainan.svelte.ts';
import type { Cfg, Sisi, View } from './types.ts';

const URUT = [1, 0, 3, 2]; // urutan gambar di tangan dan di meja: ♣ ♦ ♠ ♥, supaya merah dan hitam berselang

export class Game extends Permainan<Cfg, View> {
  constructor() {
    super({
      id: 'sekop',
      nama: '7 Sekop',
      alamat: '7-sekop',
      awalan: '7sekop.',
      urut: 'suit',
      papan: true,
      Ruang,
      cleanCfg: E.cleanCfg
    });
  }

  // ---------- turunan dari keadaan ruang ----------
  giliran = $derived(this.v?.phase === 'play' && this.v.turn === this.v.me);
  scored = $derived(this.v?.cfg.end !== 'endless'); // endless dimainkan tanpa hitung poin
  bisa = $derived(this.giliran ? E.bisaTurun(this.v!, this.v!.hand) : []);
  menutup = $derived(this.giliran && !this.bisa.length); // tidak ada yang bisa turun, jadi harus menutup kartu
  sorted = $derived.by(() => {
    const v = this.v;
    if (!v) {
      return [];
    }
    const m = this.susunan(v);
    if (m) {
      return m;
    }
    return [...v.hand].sort(
      this.sortBy === 'rank'
        ? (a, b) => E.nilai(a) - E.nilai(b) || a - b
        : (a, b) => URUT[E.suit(a)] - URUT[E.suit(b)] || E.nilai(a) - E.nilai(b)
    );
  });
  pilihan = $derived([...this.sel][0]);
  // A yang bisa ditutup di dua sisi
  sisiA = $derived(
    this.giliran && this.pilihan !== undefined && !this.menutup
      ? E.letak(this.v!.meja, this.pilihan).length > 1
      : false
  );
  nilaiku = $derived(this.v ? E.jumlah(this.v.tutupku, this.v.meja.arah) : 0);
  status = $derived.by((): { teks: string; cls: string } => {
    const v = this.v;
    const s = (teks: string, cls = '') => ({ teks, cls });
    if (!v || v.phase === 'lobby') {
      return s('');
    }
    if (this.peringatan) {
      return s(this.peringatan, 'warn');
    }
    if (v.phase !== 'play') {
      return s('Ronde selesai');
    }
    if (!this.giliran) {
      return s(
        v.hand.length
          ? `Giliran ${this.names(v.turn)}`
          : `Kartumu habis. Giliran ${this.names(v.turn)}`
      );
    }
    if (v.pembuka) {
      return s('Giliranmu: buka dengan 7♠', 'mine');
    }
    if (this.sisiA) {
      return s('Tutup bawah (sesudah 2) atau atas (sesudah K)?', 'mine');
    }
    return this.menutup
      ? s(
          this.pilihan === undefined
            ? 'Tidak ada yang bisa turun. Tutup 1 kartu'
            : `Tutup ${E.cardLabel(this.pilihan)}, nilainya ${E.beban(this.pilihan, v.meja.arah)}`,
          'mine'
        )
      : s('Giliranmu: turunkan 1 kartu', 'mine');
  });
  bendera = $derived(this.v ? cfgText(this.v.cfg) : '');

  // ---------- keadaan baru dari ruang ----------
  protected kabar(old: View | null, v: View) {
    const l = v.last;
    const baru = l && old && (old.last?.by !== l.by || old.seq !== v.seq) && old.round === v.round;
    if (baru) {
      this.bunyi(l.tutup ? 'skip' : 'card');
      if (l.c !== undefined && E.nilai(l.c) === E.A) {
        const s = E.SUITS[E.suit(l.c)];
        this.toast(
          `A${s} tutup ${l.sisi}. ${s} selesai${old.meja.arah ? ', sisa kartunya mati.' : `, dan A lain harus tutup ${l.sisi} juga.`}`,
          3400
        );
      }
    }
    if (this.giliran && (old?.turn !== v.me || old?.phase !== 'play' || old.round !== v.round)) {
      this.bunyi('turn');
      if (v.pembuka) {
        this.sel = new Set([E.S7]);
      } else if (this.bisa.length === 1) {
        this.sel = new Set(this.bisa);
      }
    }
    if (!this.giliran) {
      this.sel = new Set();
    }
    if (v.phase !== 'play' && old?.phase === 'play' && v.akhir?.bersih != null) {
      this.toast(`${this.names(v.akhir.bersih)} habis tanpa menutup kartu!`, 2400);
    }
  }
  // Urutan di papan hasil: juara ronde ini, atau poin terbanyak lalu juara 1 terbanyak kalau permainan sudah selesai.
  peringkat() {
    const v = this.v!;
    return v.phase === 'over'
      ? E.peringkat(v.scores.map((x, i) => -(x * 1e4 + v.wins[i])))
      : v.akhir!.juara;
  }
  urutanHasil() {
    const j = this.peringkat();
    return [0, 1, 2, 3].sort((a, b) => j[a] - j[b]);
  }
  protected menang() {
    return this.peringkat()[this.v!.me] === 1;
  }
  protected gambar(fresh: boolean) {
    const v = this.v;
    const scene = this.scene!;
    if (!v || v.phase === 'lobby') {
      return;
    }
    scene.setPeople([1, 2, 3].map((r) => cleanAvatar(v.seats[(v.me + r) % 4].av)));
    if (fresh) {
      const gambar = [0, 1, 2, 3].sort((a, b) => URUT[a] - URUT[b]);
      scene.setPapan(
        gambar.map((s) => E.susunan(v.meja, s)),
        gambar.map((s) => E.kartu(7, s)),
        gambar.map((s) => !!v.meja.baris[s]?.as),
        v.tertutup,
        v.last ? v.last.by : -1,
        v.me
      );
    }
    scene.setHand(
      this.sorted,
      this.giliran && !this.menutup ? new Set(this.bisa) : null,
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
      return this.pilih([]);
    }
    if (this.giliran && !this.menutup) {
      const r = E.check(v, v.hand, { c });
      if (r.err && !r.pilih) {
        return this.warn(r.err);
      }
    }
    this.pilih([c]);
  }
  mainkan(sisi?: Sisi) {
    const c = this.pilihan;
    const v = this.v;
    if (!v || !this.giliran || c === undefined) {
      return;
    }
    if (this.menutup) {
      this.send({ a: 'tutup', c });
      return;
    }
    const r = E.check(v, v.hand, { c, sisi });
    if (r.err) {
      return this.warn(r.err);
    }
    this.send({ a: 'play', c, sisi });
  }
  saran() {
    const v = this.v!;
    if (!this.giliran) {
      return;
    }
    const m = chooseMove({ ...v, tanpa: [[], [], [], []] }, v.hand);
    this.pilih([m.c]);
    if (this.sisiA) {
      this.toast(`Saran: tutup A di ${m.sisi}.`);
    }
  }
}
