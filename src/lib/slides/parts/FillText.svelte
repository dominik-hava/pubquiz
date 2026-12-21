<script>
  let { question, withAnswer = false } = $props();

  let parts = $derived(String(question.text).split(/_{3,}/));
</script>

{#each parts as part, index}
  {part}
  {#if index < parts.length - 1}
    {#if withAnswer}
      <span class="blank before-reveal"></span><span class="chip inline reveal">{question.answer}</span>
    {:else}
      <span class="blank"></span>
    {/if}
  {/if}
{/each}
