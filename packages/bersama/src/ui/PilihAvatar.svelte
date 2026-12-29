<script lang="ts">
  // Dialog memilih avatar: daftar siap pakai, lalu bagian-bagiannya satu per satu.
  import { PARTS, PRESETS, cleanAvatar, randomAvatar, avatarName } from '../avatar.js';
  import Dialog from './Dialog.svelte';

  type Avatar = number[];
  let {
    buka = $bindable(),
    avatar,
    foto,
    pilih,
    onclose
  }: {
    buka: boolean;
    avatar: Avatar;
    foto: (list: Avatar[], view?: string) => string[];
    pilih: (a: Avatar) => void;
    onclose: () => void;
  } = $props();
  const VIEWS: [number, string][] = [
    [3, 'head'],
    [4, 'face'],
    [5, 'body']
  ];
  const parts = PARTS as [string, (string | [string, number])[]][];
  const presets = PRESETS as [string, Avatar][];
  let daftar = $state.raw<string[]>([]);
  const potongan = $state<Record<string, string>>({});

  // Pratinjau tiap pilihan kepala, wajah, dan pakaian, dipasang di avatar sekarang. Dicicil per frame supaya tidak tersendat.
  $effect(() => {
    if (!buka) {
      return;
    }
    const av = avatar;
    let batal = false;
    if (!daftar.length) {
      daftar = foto(presets.map((p) => p[1]));
    }
    const todo = VIEWS.flatMap(([p, view]) =>
      parts[p][1].map((_, i) => ({
        id: `${p}-${i}`,
        view,
        av: av.map((n, k) => (k === p ? i : n))
      }))
    );
    const step = () => {
      if (batal) {
        return;
      }
      for (const t of todo.splice(0, 3)) {
        potongan[t.id] = foto([t.av], t.view)[0];
      }
      if (todo.length) {
        requestAnimationFrame(step);
      }
    };
    step();
    return () => {
      batal = true;
    };
  });
  const ganti = (p: number, i: number) =>
    pilih(cleanAvatar(avatar.map((n, k) => (k === p ? i : n))));
</script>

<Dialog id="avatar" judul="Pilih avatar" bind:buka {onclose}>
  <div class="now">
    <img id="avnow" alt="" src={foto([avatar])[0]} />
    <div>
      <strong id="avname">{avatarName(avatar)}</strong><button
        id="avrand"
        onclick={() => pilih(randomAvatar())}
      >
        Acak
      </button>
    </div>
  </div>
  <div id="presets">
    <div class="grid">
      {#each presets as [nama, a], i (nama)}<button
          class="face"
          id="pre-{i}"
          aria-pressed={String(a) === String(avatar)}
          onclick={() => pilih(a)}
        >
          <img alt="" src={daftar[i]} /><span>{nama}</span>
        </button>{/each}
    </div>
  </div>
  <h3>Buat sendiri</h3>
  <div id="parts">
    {#each parts as [judul, opts], p (judul)}
      <fieldset>
        <legend>{judul}</legend>
        <div class={['seg', p < 3 ? 'colors' : 'looks']}>
          {#each opts as o, i (i)}<label>
              <input
                type="radio"
                name="part{p}"
                id="part-{p}-{i}"
                aria-label={typeof o === 'string' ? o : o[0]}
                checked={avatar[p] === i}
                onchange={() => ganti(p, i)}
              />{#if typeof o === 'string'}<span title={o}>
                  <img alt="" src={potongan[`${p}-${i}`]} />
                </span>{:else}<span
                  title={o[0]}
                  style="background:#{o[1].toString(16).padStart(6, '0')}"
                ></span>{/if}
            </label>{/each}
        </div>
      </fieldset>
    {/each}
  </div>
</Dialog>
