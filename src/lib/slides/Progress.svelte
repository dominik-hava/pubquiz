<script>
  let { current, total } = $props();
</script>

{#if total > 15}
  <span class="progress-text">{current} / {total}</span>
{:else}
  <div class="dots">
    {#each { length: total } as _, index}
      <span class={{ on: index < current }}></span>
    {/each}
  </div>
{/if}
