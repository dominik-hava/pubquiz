<script>
  import BackgroundIcons from './BackgroundIcons.svelte';

  let { children } = $props();
</script>

<section class="slide center">
  <BackgroundIcons />
  <div class="card solo">{@render children()}</div>
</section>
