<script lang="ts">
  // Dialog memilih avatar: daftar siap pakai, lalu bagian-bagiannya satu per satu.
  import { PARTS, PRESETS, cleanAvatar, randomAvatar, avatarName } from '../avatar/avatar.js';
  import Dialog from './Dialog.svelte';

  type Avatar = number[];
  let {
    open = $bindable(),
    avatar,
    portraits,
    onpick,
    onclose
  }: {
    open: boolean;
    avatar: Avatar;
    portraits: (list: Avatar[], view?: string) => string[];
    onpick: (a: Avatar) => void;
    onclose: () => void;
  } = $props();
  const VIEWS: [number, string][] = [
    [3, 'head'],
    [4, 'face'],
    [5, 'body']
  ];
  const parts = PARTS as [string, (string | [string, number])[]][];
  const presets = PRESETS as [string, Avatar][];
  let presetImages = $state.raw<string[]>([]);
  const partImages = $state<Record<string, string>>({});

  // Pratinjau tiap pilihan kepala, wajah, dan pakaian, dipasang di avatar sekarang. Dicicil per frame supaya tidak tersendat.
  $effect(() => {
    if (!open) {
      return;
    }
    const av = avatar;
    let cancelled = false;
    if (!presetImages.length) {
      presetImages = portraits(presets.map((p) => p[1]));
    }
    const todo = VIEWS.flatMap(([p, view]) =>
      parts[p][1].map((_, i) => ({
        id: `${p}-${i}`,
        view,
        av: av.map((n, k) => (k === p ? i : n))
      }))
    );
    const step = () => {
      if (cancelled) {
        return;
      }
      for (const t of todo.splice(0, 3)) {
        partImages[t.id] = portraits([t.av], t.view)[0];
      }
      if (todo.length) {
        requestAnimationFrame(step);
      }
    };
    step();
    return () => {
      cancelled = true;
    };
  });
  const setPart = (p: number, i: number) =>
    onpick(cleanAvatar(avatar.map((n, k) => (k === p ? i : n))));
</script>

<Dialog id="avatar" title="Pilih avatar" bind:open {onclose}>
  <div class="now">
    <img id="avnow" alt="" src={portraits([avatar])[0]} />
    <div>
      <strong id="avname">{avatarName(avatar)}</strong><button
        id="avrand"
        onclick={() => onpick(randomAvatar())}
      >
        Acak
      </button>
    </div>
  </div>
  <div id="presets">
    <div class="grid">
      {#each presets as [name, a], i (name)}<button
          class="face"
          id="pre-{i}"
          aria-pressed={String(a) === String(avatar)}
          onclick={() => onpick(a)}
        >
          <img alt="" src={presetImages[i]} /><span>{name}</span>
        </button>{/each}
    </div>
  </div>
  <h3>Buat sendiri</h3>
  <div id="parts">
    {#each parts as [title, opts], p (title)}
      <fieldset>
        <legend>{title}</legend>
        <div class={['seg', p < 3 ? 'colors' : 'looks']}>
          {#each opts as o, i (i)}<label>
              <input
                type="radio"
                name="part{p}"
                id="part-{p}-{i}"
                aria-label={typeof o === 'string' ? o : o[0]}
                checked={avatar[p] === i}
                onchange={() => setPart(p, i)}
              />{#if typeof o === 'string'}<span title={o}>
                  <img alt="" src={partImages[`${p}-${i}`]} />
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
