<script lang="ts">
  const { loud = false }: { loud?: boolean } = $props();
</script>

<i class={['mic', { loud }]} title="Mic menyala">
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <rect x="9" y="3" width="6" height="11" rx="3" /><path d="M6 11.5a6 6 0 0 0 12 0M12 17.5V21" />
  </svg>
</i>
