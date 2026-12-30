<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    title: string;
    path: string;
    kind: 'kupang' | 'spades' | 'tj';
    description: string;
    tags: Snippet;
    fan: Snippet;
  }
  const { title, path, kind, description, tags, fan }: Props = $props();
</script>

<article class={kind}>
  <ul class="tags">{@render tags()}</ul>
  <div class="card-fan" aria-hidden="true">{@render fan()}</div>
  <div class="about">
    <h2>{title}</h2>
    <p>{description}</p>
  </div>
  <a class="main" href="./{path}" data-sveltekit-reload>
    Main {title}
    <svg viewBox="0 0 12 14" aria-hidden="true"><path d="M1 1l10 6-10 6z" /></svg>
  </a>
</article>
