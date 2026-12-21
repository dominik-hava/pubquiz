<script>
  import { useBuilder } from './store.svelte.js';
  import { QUESTION_TYPES } from '../quiz/model.js';

  const builder = useBuilder();

  function isSelected(selection) {
    const current = builder.selection;
    if (current.kind !== selection.kind) return false;
    return ['round', 'topic', 'question'].every((key) => current[key] === selection[key]);
  }

  function questionLabel(question, number) {
    const text = question.text.replace(/_{3,}/g, '…').trim();
    return text || `${QUESTION_TYPES[question.type]?.label || 'Otázka'} ${number}`;
  }

  // Questions are numbered through the whole round, like on the slides.
  function questionNumber(round, topicIndex, questionIndex) {
    let number = questionIndex + 1;
    for (let index = 0; index < topicIndex; index += 1) number += round.topic[index].question.length;
    return number;
  }
</script>

{#snippet item(selection, label, extraClass = '')}
  <button
    class={['outline-item', extraClass, { selected: isSelected(selection), 'has-error': builder.hasErrorAt(selection) }]}
    onclick={() => builder.select(selection)}
  >
    <span class="outline-label">{label}</span>
  </button>
{/snippet}

<nav class="outline" aria-label="Obsah kvízu">
  {@render item({ kind: 'quiz' }, builder.draft.quiz.title || 'Kvíz bez názvu', 'level-quiz')}

  {#each builder.draft.round as round, roundIndex (round._id)}
    {@render item({ kind: 'round', round: roundIndex }, `${roundIndex + 1}. kolo${round.author ? ' · ' + round.author : ''}`, 'level-round')}

    {#each round.topic as topic, topicIndex (topic._id)}
      {@render item({ kind: 'topic', round: roundIndex, topic: topicIndex }, topic.name || 'Téma bez názvu', 'level-topic')}

      {#each topic.question as question, questionIndex (question._id)}
        {@const number = questionNumber(round, topicIndex, questionIndex)}
        {@render item(
          { kind: 'question', round: roundIndex, topic: topicIndex, question: questionIndex },
          `${number}. ${questionLabel(question, number)}`,
          'level-question'
        )}
      {/each}
      <button class="outline-add level-question" onclick={() => builder.addQuestion(roundIndex, topicIndex)}>+ otázka</button>
    {/each}

    <button class="outline-add level-topic" onclick={() => builder.addTopic(roundIndex)}>+ téma</button>
    {#if round.guess}
      {@render item({ kind: 'guess', round: roundIndex }, `Tipovačka${round.guess.text ? ': ' + round.guess.text : ''}`, 'level-topic')}
    {:else}
      <button class="outline-add level-topic" onclick={() => builder.addGuess(roundIndex)}>+ tipovačka</button>
    {/if}
  {/each}

  <button class="outline-add level-round" onclick={() => builder.addRound()}>+ kolo</button>
</nav>
