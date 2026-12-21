<script>
  import { useBuilder } from './store.svelte.js';
  import { QUESTION_TYPES, LETTERS } from '../quiz/model.js';
  import { pairLetterFor, setPairLetter } from './draft.js';
  import MediaField from './MediaField.svelte';

  const builder = useBuilder();
  let question = $derived(builder.selectedQuestion);
  let mediaKind = $derived(QUESTION_TYPES[question.type]?.media);

  const ACCEPT = { image: 'image/*', video: 'video/*', audio: 'audio/*' };

  function toggleCorrect(letter) {
    if (question.correct.includes(letter)) {
      question.correct = question.correct.filter((item) => item !== letter);
    } else {
      question.correct = [...question.correct, letter].sort();
    }
  }

  function addOption() {
    if (question.options.length < LETTERS.length) question.options.push('');
  }

  function removeOption(index) {
    const removedLetter = LETTERS[index];
    question.options.splice(index, 1);
    question.correct = question.correct
      .filter((letter) => letter !== removedLetter)
      .map((letter) => (LETTERS.indexOf(letter) > index ? LETTERS[LETTERS.indexOf(letter) - 1] : letter));
  }

  function addPair() {
    question.left.push('');
    question.right.push('');
  }

  function removePair(index) {
    const letters = question.left.map((_, leftIndex) => pairLetterFor(question, leftIndex));
    letters.splice(index, 1);
    question.left.splice(index, 1);
    question.right.splice(index, 1);
    const lastLetter = LETTERS[question.right.length - 1];
    question.correct = '';
    letters.forEach((letter, leftIndex) => {
      if (letter && letter <= lastLetter) setPairLetter(question, leftIndex, letter);
    });
  }
</script>

<label class="field">
  <span class="field-label">Typ otázky</span>
  <select value={question.type} onchange={(event) => builder.setQuestionType(event.target.value)}>
    {#each Object.entries(QUESTION_TYPES) as [type, definition]}
      <option value={type}>{definition.label}</option>
    {/each}
  </select>
</label>

{#if question.type === 'fill'}
  <label class="field">
    <span class="field-label">Zadání nad otázkou</span>
    <input bind:value={question.prompt} placeholder="např. Doplňte přísloví" />
  </label>
{/if}

<label class="field">
  <span class="field-label">Otázka</span>
  <textarea rows="3" bind:value={question.text}></textarea>
  {#if question.type === 'fill'}<span class="field-hint">Mezeru napiš jako tři podtržítka: ___</span>{/if}
</label>

{#if question.type === 'choice'}
  <fieldset class="field">
    <legend class="field-label">Možnosti (zaškrtni správné)</legend>
    {#each question.options as _, index}
      <div class="list-row">
        <label class="correct-toggle" title="Správná odpověď">
          <input type="checkbox" checked={question.correct.includes(LETTERS[index])} onchange={() => toggleCorrect(LETTERS[index])} />
          <span>{LETTERS[index]}</span>
        </label>
        <input bind:value={question.options[index]} aria-label="Možnost {LETTERS[index]}" />
        <button class="icon-button" aria-label="Odebrat možnost {LETTERS[index]}" onclick={() => removeOption(index)}>×</button>
      </div>
    {/each}
    {#if question.options.length < LETTERS.length}
      <button class="link" onclick={addOption}>+ možnost</button>
    {/if}
  </fieldset>
{/if}

{#if question.type === 'pairs'}
  <fieldset class="field">
    <legend class="field-label">Dvojice</legend>
    <div class="pairs-editor">
      <span class="field-hint">Vlevo</span><span class="field-hint">Vpravo</span><span class="field-hint">Patří k</span><span></span>
      {#each question.left as _, index}
        <input bind:value={question.left[index]} aria-label="Vlevo {index + 1}" />
        <input bind:value={question.right[index]} aria-label="Vpravo {LETTERS[index]}" />
        <select
          aria-label="Dvojice pro {index + 1}"
          value={pairLetterFor(question, index)}
          onchange={(event) => setPairLetter(question, index, event.target.value)}
        >
          <option value="">–</option>
          {#each question.right as _, rightIndex}
            <option value={LETTERS[rightIndex]}>{LETTERS[rightIndex]}</option>
          {/each}
        </select>
        <button class="icon-button" aria-label="Odebrat dvojici {index + 1}" onclick={() => removePair(index)}>×</button>
      {/each}
    </div>
    <p class="field-hint">Vlevo se číslují 1, 2, 3…, vpravo A, B, C… Pravý sloupec piš zamíchaný.</p>
    {#if question.left.length < LETTERS.length}
      <button class="link" onclick={addPair}>+ dvojice</button>
    {/if}
  </fieldset>
{/if}

{#if mediaKind}
  <MediaField label="Soubor" accept={ACCEPT[mediaKind]} bind:value={question.file} />
  {#if mediaKind !== 'image'}
    <div class="field-row">
      <label class="field">
        <span class="field-label">Začátek (s)</span>
        <input type="number" min="0" step="1" bind:value={question.start} />
      </label>
      <label class="field">
        <span class="field-label">Konec (s)</span>
        <input type="number" min="0" step="1" bind:value={question.end} placeholder="do konce" />
      </label>
    </div>
  {/if}
{/if}

{#if question.type !== 'choice' && question.type !== 'pairs'}
  <label class="field">
    <span class="field-label">Odpověď</span>
    <input bind:value={question.answer} />
  </label>
  <label class="field">
    <span class="field-label">Uznáváme i (nepovinné)</span>
    <input bind:value={question.accept} />
  </label>
{/if}

{#if mediaKind === 'image'}
  <MediaField label="Jiný obrázek u odpovědi (nepovinné)" accept="image/*" bind:value={question.answer_file} />
{/if}

<label class="field">
  <span class="field-label">Poznámka pod otázkou (nepovinné)</span>
  <input bind:value={question.note} placeholder="např. Stačí příjmení" />
</label>

<label class="field narrow">
  <span class="field-label">Časovač (s)</span>
  <input type="number" min="0" step="5" bind:value={question.timer} placeholder="výchozí ({builder.draft.quiz.timer || 60})" />
</label>
