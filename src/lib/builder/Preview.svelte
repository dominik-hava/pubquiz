<script>
  import { useBuilder } from './store.svelte.js';
  import Slide from '../slides/Slide.svelte';

  const builder = useBuilder();

  const STAGE_WIDTH = 1920;
  const STAGE_HEIGHT = 1080;

  let width = $state(800);
  let height = $state(450);
  let showRules = $state(false);

  let scale = $derived(Math.min(width / STAGE_WIDTH, height / STAGE_HEIGHT));

  // The slide that matches the selected item, built from the live model.
  let slide = $derived.by(() => {
    const model = builder.model;
    const selection = builder.selection;
    if (!model) return null;
    if (selection.kind === 'quiz') return { kind: showRules ? 'rules' : 'intro' };

    const round = model.quiz.rounds[selection.round];
    if (!round) return null;
    if (selection.kind === 'round') return { kind: 'round-intro', round };
    if (selection.kind === 'guess') {
      if (!round.guess) return null;
      return { kind: builder.previewAnswer ? 'guess-answer' : 'guess', round, question: round.guess };
    }

    const topic = round.topics[selection.topic];
    if (!topic) return null;
    if (selection.kind === 'topic') return { kind: 'topic', round, topic };

    const question = topic.questions[selection.question];
    if (!question) return null;
    return { kind: builder.previewAnswer ? 'answer' : 'question', round, topic, question };
  });

  let hasAnswerView = $derived(['question', 'guess'].includes(builder.selection.kind));
</script>

<section class="preview">
  <div class="preview-toolbar">
    {#if hasAnswerView}
      <div class="segmented" role="group" aria-label="Náhled">
        <button aria-pressed={!builder.previewAnswer} onclick={() => (builder.previewAnswer = false)}>Otázka</button>
        <button aria-pressed={builder.previewAnswer} onclick={() => (builder.previewAnswer = true)}>Odpověď</button>
      </div>
    {:else if builder.selection.kind === 'quiz'}
      <div class="segmented" role="group" aria-label="Náhled">
        <button aria-pressed={!showRules} onclick={() => (showRules = false)}>Úvod</button>
        <button aria-pressed={showRules} onclick={() => (showRules = true)}>Pravidla</button>
      </div>
    {/if}
  </div>

  <div class="preview-area" bind:clientWidth={width} bind:clientHeight={height}>
    {#if slide}
      <div class="preview-frame" style="width: {STAGE_WIDTH * scale}px; height: {STAGE_HEIGHT * scale}px">
        <div class="stage preview-stage" style="transform: scale({scale})">
          <div class="slide-holder">
            <Slide {slide} quiz={builder.model.quiz} />
          </div>
        </div>
      </div>
    {/if}
  </div>
</section>
