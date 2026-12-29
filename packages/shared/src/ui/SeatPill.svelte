<script lang="ts">
  // Papan nama lawan: foto avatar, nama, sisa kartu, dan poin. Hanya sebutan juara yang menggantikan sisa kartu.
  import type { AnyGameController } from './game-controller.svelte.ts';
  import { cleanAvatar } from '../avatar/avatar.js';
  import SeatName from './SeatName.svelte';
  import SeatStats from './SeatStats.svelte';

  type Props = {
    game: AnyGameController;
    seat: number;
    count: number;
    closed?: number; // kartu yang ditutup, khusus 7 Sekop
    place?: number; // juara ke berapa, 0 = masih bermain
    badge?: string; // keterangan singkat di sudut, misalnya Skip
  };
  const { game, seat, count, closed = 0, place = 0, badge = '' }: Props = $props();
  const photo = $derived(game.portraits([cleanAvatar(game.v.seats[seat].av)], 'face')[0]);
</script>

<img class="photo" src={photo} alt="" />
<div class="who-text">
  <span class="seat-name"><SeatName {game} {seat} /></span>
  <SeatStats {game} {seat} {count} {closed} {place} />
</div>
{#if badge}<em>{badge}</em>{/if}
