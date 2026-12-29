// Pilihan pemain yang disimpan di browser: nama, avatar, bunyi, pengaturan permainan, dan urutan kartu.
// Nama, avatar, dan bunyi dipakai bersama oleh semua permainan. Yang lain disimpan sendiri tiap permainan.
import { cleanAvatar } from '../avatar/avatar.js';
import { sfx, type SoundName } from '../audio/sfx.ts';
import { storage } from '../client/storage.ts';
import { cleanName } from '../room/room.js';
import type { BaseCfg, Info } from './game-types.ts';

export abstract class PlayerPreferences<C extends BaseCfg> {
  cfg = $state.raw<C>(null as unknown as C);
  playerName = $state('');
  avatar = $state.raw<number[]>(cleanAvatar(null));
  sortBy = $state('rank');
  sound = $state(true);

  constructor(public info: Info) {
    this.cfg = info.cleanCfg({}) as C;
  }

  protected read<T>(key: string, fallback: T) {
    return storage.get<T>(this.info.storagePrefix + key, fallback);
  }
  protected write(key: string, value: unknown) {
    storage.set(this.info.storagePrefix + key, value);
  }
  protected loadPreferences() {
    this.cfg = this.info.cleanCfg(this.read('cfg', {})) as C;
    this.sortBy = this.read('sort', this.info.defaultSort ?? 'rank');
    this.sound = storage.get('sound', true);
    this.avatar = cleanAvatar(storage.get('avatar', null));
    this.playerName = storage.get('name', '');
  }
  protected saveCfg(cfg: object) {
    this.cfg = this.info.cleanCfg(cfg) as C;
    this.write('cfg', this.cfg);
  }
  // Nama yang dikirim ke ruang, sekaligus disimpan untuk kunjungan berikutnya.
  protected ownName() {
    const name = cleanName(this.playerName || 'Kamu');
    if (this.playerName) {
      storage.set('name', name);
    }
    return name;
  }
  setAvatar(avatar: number[]) {
    this.avatar = cleanAvatar(avatar);
    storage.set('avatar', this.avatar);
  }
  toggleSound() {
    this.sound = !this.sound;
    storage.set('sound', this.sound);
  }
  playSound(kind: SoundName) {
    if (this.sound) {
      sfx(kind);
    }
  }
}
