<script>
  import { questionSize } from './sizing.js';
  import FillText from './parts/FillText.svelte';
  import ChoiceGrid from './parts/ChoiceGrid.svelte';
  import PairColumns from './parts/PairColumns.svelte';
  import MediaFrame from './parts/MediaFrame.svelte';
  import AudioPlayer from './parts/AudioPlayer.svelte';

  let { question } = $props();
</script>

{#if question.type === 'fill'}
  {#if question.prompt}<p class="label">{question.prompt}</p>{/if}
  <h1 class="q" style="font-size: {questionSize(question.text) + 12}px"><FillText {question} /></h1>
{:else if question.type === 'choice'}
  <h1 class="q" style="font-size: {Math.min(questionSize(question.text), 80)}px">{question.text}</h1>
  <ChoiceGrid {question} />
{:else if question.type === 'pairs'}
  <h1 class="q" style="font-size: {Math.min(questionSize(question.text), 64)}px">{question.text}</h1>
  <PairColumns {question} />
{:else if question.type === 'image' || question.type === 'video'}
  <div class="row">
    <div class="text">
      <h1 class="q left" style="font-size: {questionSize(question.text, true)}px">{question.text}</h1>
      {#if question.note}<p class="note">{question.note}</p>{/if}
    </div>
    {#key `${question.file}|${question.start}|${question.end}`}
      <MediaFrame kind={question.type} file={question.file} start={question.start} end={question.end} />
    {/key}
  </div>
{:else if question.type === 'audio'}
  <h1 class="q" style="font-size: {questionSize(question.text)}px">{question.text}</h1>
  {#key `${question.file}|${question.start}|${question.end}`}
    <AudioPlayer file={question.file} start={question.start} end={question.end} />
  {/key}
{:else}
  <h1 class="q" style="font-size: {questionSize(question.text) + 8}px">{question.text}</h1>
{/if}

{#if question.note && question.type !== 'image' && question.type !== 'video'}
  <p class="note">{question.note}</p>
{:else if question.type === 'pairs' && !question.note}
  <p class="note">Pište např. 1C, 2A…</p>
{/if}
