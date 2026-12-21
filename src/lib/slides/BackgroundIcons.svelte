<script>
  import Icon from './Icon.svelte';

  const placements = [
    { name: 'ball', x: -60, y: -60, size: 300 },
    { name: 'globe', x: 1640, y: 760, size: 420 },
    { name: 'flask', x: 1760, y: 260, size: 240 },
    { name: 'film', x: -40, y: 820, size: 240 },
    { name: 'book', x: 1250, y: -70, size: 200 },
    { name: 'music', x: 640, y: -50, size: 170 }
  ];
</script>

{#each placements as icon}
  <Icon name={icon.name} size={icon.size} color="#F4EFE3" strokeWidth={1.1} class="pattern" style="left:{icon.x}px;top:{icon.y}px" />
{/each}
