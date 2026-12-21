<script>
  import { LETTERS } from '../../quiz/model.js';

  let { question } = $props();
</script>

<div class="pairs">
  <div>
    {#each question.left as item, index}
      <div class="pill small"><span class="letter">{index + 1}</span><span>{item}</span></div>
    {/each}
  </div>
  <div>
    {#each question.right as item, index}
      <div class="pill small"><span class="letter">{LETTERS[index]}</span><span>{item}</span></div>
    {/each}
  </div>
</div>
