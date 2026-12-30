<script lang="ts" module>
  // Garis ikon tombol, digambar di kotak 24 x 24.
  const PATHS = {
    back: 'M20 12H4M10 6l-6 6 6 6',
    next: 'm9 5 7 7-7 7',
    play: 'M6 4v16l14-8z',
    resume: 'M3 4v5h5M3.500 9a9 9 0 1 1-.5 4M12 7v5l4 2',
    friends:
      'M2 20v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1M9 3.500a3.500 3.500 0 1 1 0 7 3.500 3.500 0 0 1 0-7M16 3.800a3.500 3.500 0 0 1 0 6.400M18.500 14.300A5 5 0 0 1 22 19v1',
    pencil: 'm4 20 1-5L16 4l4 4L9 19zM13.500 6.500l4 4',
    edit: 'M11 4H4v16h16v-7M9 15l1-4 8.500-8.500 3 3L13 14z',
    settings:
      'M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6M10 2h4l.7 3 2.300 1.300 2.900-.9 2 3.400L19.700 11v2l2.200 2.200-2 3.400-2.900-.9-2.300 1.300-.7 3h-4l-.7-3L7 17.700l-2.900.9-2-3.400L4.300 13v-2L2.100 8.800l2-3.400 2.900.9L9.300 5z',
    rules: 'M12 6v15M12 6c-2-2-5-2-10-2v14c5 0 8 0 10 3 2-3 5-3 10-3V4c-5 0-8 0-10 2z'
  };
  export type IconName = keyof typeof PATHS;
</script>

<script lang="ts">
  const { name }: { name: IconName } = $props();
</script>

<svg class="button-icon" viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[name]} /></svg>
