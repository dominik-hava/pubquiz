<script>
  import BackgroundIcons from './BackgroundIcons.svelte';
  import Progress from './Progress.svelte';
  import TimerRing from '../present/TimerRing.svelte';

  let { label, progress = null, tab, cardClass = '', slideClass = '', timer = null, children } = $props();
</script>

<section class="slide {slideClass}">
  <BackgroundIcons />
  {#if label}
    <div class="top">
      <span>{label}</span>
      {#if progress}<Progress current={progress.current} total={progress.total} />{/if}
    </div>
  {/if}
  <div class="tab">{tab}</div>
  <div class="card {cardClass}">
    {@render children()}
    {#if timer && timer.visible}<TimerRing {timer} />{/if}
  </div>
</section>
