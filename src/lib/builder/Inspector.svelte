<script>
  import { useBuilder } from './store.svelte.js';
  import { TOPIC_ICONS } from '../icons.js';
  import { DEFAULT_RULES } from '../quiz/model.js';
  import Icon from '../slides/Icon.svelte';
  import QuestionForm from './QuestionForm.svelte';
  import ConfirmDialog from '../ui/ConfirmDialog.svelte';

  const builder = useBuilder();
  let removeDialogOpen = $state(false);

  let selection = $derived(builder.selection);
  let problems = $derived(builder.problemsAt(selection));
  let canReorder = $derived(['round', 'topic', 'question'].includes(selection.kind));
  let canRemove = $derived(selection.kind !== 'quiz');
  let guess = $derived(selection.kind === 'guess' ? builder.draft.round[selection.round]?.guess : null);

  const HEADINGS = { quiz: 'Kvíz', round: 'Kolo', topic: 'Téma', question: 'Otázka', guess: 'Tipovačka' };

  let rulesText = {
    get value() {
      return builder.draft.quiz.rules.join('\n');
    },
    set value(text) {
      builder.draft.quiz.rules = text.split('\n');
    }
  };
</script>

<aside class="inspector">
  <header class="inspector-head">
    <h2>{HEADINGS[selection.kind]}</h2>
    <div class="inspector-actions">
      {#if canReorder}
        <button class="icon-button" aria-label="Posunout výš" disabled={!builder.canMove(selection, -1)} onclick={() => builder.move(selection, -1)}>↑</button>
        <button class="icon-button" aria-label="Posunout níž" disabled={!builder.canMove(selection, 1)} onclick={() => builder.move(selection, 1)}>↓</button>
      {/if}
      {#if canRemove}
        <button class="btn small danger" onclick={() => (removeDialogOpen = true)}>Smazat</button>
      {/if}
    </div>
  </header>

  {#if problems.length > 0}
    <ul class="problems">
      {#each problems as problem}
        <li class={problem.level}>{problem.text}</li>
      {/each}
    </ul>
  {/if}

  <div class="form">
    {#if selection.kind === 'quiz'}
      <label class="field">
        <span class="field-label">Název kvízu</span>
        <input value={builder.draft.quiz.title} oninput={(event) => builder.updateTitle(event.target.value)} />
      </label>
      <label class="field">
        <span class="field-label">Podnázev (místo, datum)</span>
        <input bind:value={builder.draft.quiz.subtitle} />
      </label>
      <div class="field-row">
        <label class="field">
          <span class="field-label">Časovač otázek (s)</span>
          <input type="number" min="5" step="5" bind:value={builder.draft.quiz.timer} />
        </label>
        <label class="field">
          <span class="field-label">Odevzdání archů (s)</span>
          <input type="number" min="5" step="5" bind:value={builder.draft.quiz.handin_timer} />
        </label>
      </div>
      <label class="check"><input type="checkbox" bind:checked={builder.draft.quiz.show_intro} /> Úvodní snímek s názvem</label>
      <label class="check"><input type="checkbox" bind:checked={builder.draft.quiz.show_rules} /> Snímek s pravidly</label>
      {#if builder.draft.quiz.show_rules}
        <label class="field">
          <span class="field-label">Pravidla (každé na řádek, prázdné = výchozí)</span>
          <textarea rows="6" bind:value={rulesText.value} placeholder={DEFAULT_RULES.join('\n')}></textarea>
        </label>
      {/if}

    {:else if selection.kind === 'round'}
      <label class="field">
        <span class="field-label">Kdo kolo připravil</span>
        <input bind:value={builder.selectedRound.author} />
      </label>
      <label class="field">
        <span class="field-label">Název kola (nepovinné, jinak se použijí témata)</span>
        <input bind:value={builder.selectedRound.title} />
      </label>

    {:else if selection.kind === 'topic'}
      <label class="field">
        <span class="field-label">Název tématu</span>
        <input bind:value={builder.selectedTopic.name} />
      </label>
      <fieldset class="field">
        <legend class="field-label">Ikona</legend>
        <div class="icon-picker">
          {#each TOPIC_ICONS as name}
            <button
              class={['icon-choice', { chosen: builder.selectedTopic.icon === name }]}
              aria-label={name}
              aria-pressed={builder.selectedTopic.icon === name}
              onclick={() => (builder.selectedTopic.icon = name)}
            >
              <Icon {name} size={28} color="#1D3A2B" />
            </button>
          {/each}
        </div>
      </fieldset>
      <button class="btn small" onclick={() => builder.addQuestion(selection.round, selection.topic)}>+ Přidat otázku</button>

    {:else if selection.kind === 'question' && builder.selectedQuestion}
      {#key builder.selectedQuestion._id}
        <QuestionForm />
      {/key}

    {:else if selection.kind === 'guess' && guess}
      <label class="field">
        <span class="field-label">Otázka</span>
        <textarea rows="3" bind:value={guess.text}></textarea>
      </label>
      <label class="field">
        <span class="field-label">Odpověď (číslo)</span>
        <input bind:value={guess.answer} />
      </label>
      <label class="field">
        <span class="field-label">Poznámka (nepovinné)</span>
        <input bind:value={guess.note} placeholder="Bod získá nejbližší odhad" />
      </label>
      <label class="field narrow">
        <span class="field-label">Časovač (s)</span>
        <input type="number" min="0" step="5" bind:value={guess.timer} placeholder="výchozí ({builder.draft.quiz.timer || 60})" />
      </label>
    {/if}
  </div>
</aside>

<ConfirmDialog
  bind:open={removeDialogOpen}
  title="Smazat {HEADINGS[selection.kind].toLowerCase()}?"
  message="Smaže se i všechno, co obsahuje. Dokud kvíz neuložíš, soubor se nezmění."
  confirmLabel="Smazat"
  onConfirm={() => builder.remove(selection)}
/>
