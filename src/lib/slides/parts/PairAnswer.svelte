<script>
  import { LETTERS } from '../../quiz/model.js';

  let { question } = $props();

  let summary = $derived(question.pairs.map(([number, letter]) => number + letter).join(' · '));
</script>

<div class="grid-2 reveal">
  {#each question.pairs as [number, letter]}
    <div class="pill small correct">
      <span class="letter">{number}</span>
      <span>{question.left[number - 1] ?? '?'}</span>
      <span class="arrow">→</span>
      <span class="strong">{question.right[LETTERS.indexOf(letter)] ?? '?'}</span>
      <span class="letter">{letter}</span>
    </div>
  {/each}
</div>
<p class="summary reveal">{summary}</p>
