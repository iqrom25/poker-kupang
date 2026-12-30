<script lang="ts">
  import CardRow from './CardRow.svelte';
  import type { Lesson } from './lessons.ts';

  interface Props {
    lessons: Lesson[];
    question: string;
    tableTitle?: string;
  }
  const { lessons, question, tableTitle = 'Di meja' }: Props = $props();
  let current = $state(0);
  let picked = $state(-1);
  const lesson = $derived(lessons[current]);
  const answer = $derived(lesson.choices[picked]);
  function open(i: number) {
    current = i;
    picked = -1;
  }
</script>

<div class="practice">
  <div class="lesson-names" role="group" aria-label="Pilih latihan">
    {#each lessons as { name }, i (name)}
      <button aria-pressed={i === current} onclick={() => open(i)}>{name}</button>
    {/each}
  </div>
  <p class="rule">{lesson.rule}</p>
  <div class="on-table">
    <h4>{tableTitle}</h4>
    <CardRow cards={lesson.table} />
  </div>
  <div class="in-hand">
    <h4>{question}</h4>
    <div class="choices">
      {#each lesson.choices as { cards, ok }, i (cards)}
        <button
          class={{ right: picked === i && ok, wrong: picked === i && !ok }}
          aria-pressed={picked === i}
          onclick={() => (picked = i)}
        >
          <CardRow {cards} />
        </button>
      {/each}
    </div>
    <p class="answer" aria-live="polite">
      {#if answer}
        <b>{answer.ok ? 'Betul!' : 'Belum tepat.'}</b> {answer.why}
      {:else}
        Tekan salah satu kartu.
      {/if}
    </p>
  </div>
</div>
