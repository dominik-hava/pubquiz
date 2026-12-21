<script>
  import { LETTERS } from '../../quiz/model.js';

  let { question, showCorrect = false } = $props();

  function stateOf(index) {
    if (!showCorrect) return '';
    return question.correct.includes(LETTERS[index]) ? 'correct' : 'wrong';
  }
</script>

<div class="grid-2">
  {#each question.options as option, index}
    <div class="pill {stateOf(index)}">
      <span class="letter">{LETTERS[index]}</span>
      <span>{option}</span>
    </div>
  {/each}
</div>
