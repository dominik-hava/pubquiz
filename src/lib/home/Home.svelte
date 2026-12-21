<script>
  import { onMount } from 'svelte';
  import KeyHelp from '../ui/KeyHelp.svelte';
  import { loadAllQuizzes } from '../quiz/api.js';
  import { findMissingMedia } from '../quiz/media-check.js';
  import { roundsWord, questionsWord, errorsWord } from '../format.js';

  let { onPlay, onEdit, onCreate, selectedFile = $bindable(null) } = $props();

  let entries = $state([]);
  let loading = $state(true);
  let loadError = $state('');
  let startRound = $state('');

  let selected = $derived(entries.find((entry) => entry.fileName === selectedFile) || null);

  onMount(refresh);

  async function refresh() {
    loading = true;
    loadError = '';
    try {
      entries = await loadAllQuizzes();
    } catch (error) {
      loadError = error.message;
      entries = [];
    }
    loading = false;

    if (!entries.some((entry) => entry.fileName === selectedFile)) {
      const firstPlayable = entries.find((entry) => entry.playable);
      selectedFile = (firstPlayable || entries[0])?.fileName ?? null;
    }
  }

  $effect(() => {
    const entry = selected;
    if (!entry || !entry.quiz || entry.missingMedia) return;
    findMissingMedia(entry.quiz).then((missing) => (entry.missingMedia = missing));
  });

  function select(entry) {
    selectedFile = entry.fileName;
    startRound = '';
  }

  function warningsOf(entry) {
    return entry.warnings.concat(entry.missingMedia || []);
  }
</script>

<main class="home">
  <div class="panel">
    <header class="panel-head">
      <h1>Pub kvíz</h1>
      <div class="actions">
        <button class="btn" onclick={refresh}>Načíst znovu</button>
        <button class="btn primary" onclick={onCreate}>Nový kvíz</button>
      </div>
    </header>
    <p class="muted-light">Kvízy se načítají ze složky <b>quizzes/</b>. Vyber jeden a spusť ho, nebo ho uprav.</p>

    <div class="quiz-list" role="radiogroup" aria-label="Kvízy">
      {#if loading}
        <p class="message">Načítám kvízy…</p>
      {:else if loadError}
        <p class="message">{loadError} Běží server? Spusť <b>start.command</b> nebo <code>python3 server.py</code>.</p>
      {:else if entries.length === 0}
        <p class="message">Ve složce <b>quizzes/</b> zatím není žádný kvíz. Vytvoř ho tlačítkem <b>Nový kvíz</b>.</p>
      {:else}
        {#each entries as entry (entry.fileName)}
          <button class="quiz-item" role="radio" aria-checked={entry === selected} onclick={() => select(entry)}>
            {#if entry.quiz}
              <span class="name">{entry.quiz.title}</span>
              <span class="meta">
                {entry.quiz.rounds.length} {roundsWord(entry.quiz.rounds.length)}{entry.quiz.subtitle ? ` · ${entry.quiz.subtitle}` : ''} · {entry.fileName}
                {#if !entry.playable}<span class="error"> · {entry.errors.length} {errorsWord(entry.errors.length)}</span>{/if}
              </span>
            {:else}
              <span class="name">{entry.fileName}</span>
              <span class="meta error">chyba v zápisu – nejde otevřít</span>
            {/if}
          </button>
        {/each}
      {/if}
    </div>

    {#if selected}
      <section class="details">
        <h2>{selected.quiz ? selected.quiz.title : selected.fileName}</h2>

        {#if selected.quiz}
          <ol class="rounds">
            {#each selected.quiz.rounds as round}
              <li>
                {round.topics.map((topic) => topic.name).filter(Boolean).join(' · ') || 'bez tématu'}
                {#if round.author}<span class="muted">({round.author})</span>{/if}
                – {round.questions.length} {questionsWord(round.questions.length)}{round.guess ? ' + tipovačka' : ''}
              </li>
            {/each}
          </ol>
        {/if}

        {#if !selected.playable}
          <p class="error"><b>Kvíz zatím nejde spustit – oprav tyto chyby:</b></p>
        {/if}
        {#if selected.errors.length > 0 || warningsOf(selected).length > 0}
          <ul class="issues">
            {#each selected.errors as text}<li class="error">{text}</li>{/each}
            {#each warningsOf(selected) as text}<li class="warning">{text}</li>{/each}
          </ul>
        {/if}

        <div class="start-row">
          {#if selected.playable}
            <label for="start-at">Začít</label>
            <select id="start-at" bind:value={startRound}>
              <option value="">Od začátku</option>
              {#each selected.quiz.rounds as round, index}
                <option value={String(index)}>Od {round.number}. kola</option>
              {/each}
            </select>
            <button class="btn primary" onclick={() => onPlay(selected.quiz, startRound === '' ? null : Number(startRound))}>Spustit kvíz</button>
          {/if}
          {#if selected.data}
            <button class="btn plain" onclick={() => onEdit(selected.fileName)}>Upravit</button>
          {/if}
        </div>
      </section>
    {/if}

    <h2>Ovládání při kvízu</h2>
    <KeyHelp />

    <p class="muted-light">Arch pro týmy k vytištění: <a href="/arch.html" target="_blank">arch.html</a> (A4, jeden arch na kolo)</p>
  </div>
</main>
