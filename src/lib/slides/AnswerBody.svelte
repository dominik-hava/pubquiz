<script>
  import { questionSize } from './sizing.js';
  import FillText from './parts/FillText.svelte';
  import ChoiceGrid from './parts/ChoiceGrid.svelte';
  import PairAnswer from './parts/PairAnswer.svelte';
  import MediaFrame from './parts/MediaFrame.svelte';
  import AudioPlayer from './parts/AudioPlayer.svelte';

  let { question } = $props();

  let answerFile = $derived(question.answerFile || question.file);
</script>

{#if question.type === 'fill'}
  {#if question.prompt}<p class="label">{question.prompt}</p>{/if}
  <h1 class="q" style="font-size: {questionSize(question.text) + 12}px"><FillText {question} withAnswer /></h1>
{:else if question.type === 'choice'}
  <p class="sub question-small">{question.text}</p>
  <ChoiceGrid {question} showCorrect />
{:else if question.type === 'pairs'}
  <p class="sub question-small">{question.text}</p>
  <PairAnswer {question} />
{:else if question.type === 'image' || question.type === 'video'}
  <div class="row">
    <div class="text">
      <p class="sub left question-small">{question.text}</p>
      <span class="chip reveal medium">{question.answer}</span>
      {#if question.accept}<p class="note reveal">Uznáváme i: {question.accept}</p>{/if}
    </div>
    {#key `${answerFile}|${question.start}|${question.end}`}
      <MediaFrame kind={question.type} file={answerFile} start={question.start} end={question.end} />
    {/key}
  </div>
{:else}
  <p class="sub question-small">{question.text}</p>
  <span class="chip reveal">{question.answer}</span>
  {#if question.type === 'audio'}
    {#key `${answerFile}|${question.start}|${question.end}`}
      <AudioPlayer file={answerFile} start={question.start} end={question.end} />
    {/key}
  {/if}
{/if}

{#if question.accept && question.type !== 'image' && question.type !== 'video'}
  <p class="note reveal">Uznáváme i: {question.accept}</p>
{/if}
