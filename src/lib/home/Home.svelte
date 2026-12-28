<script>
  import { onMount } from 'svelte';
  import KeyHelp from '../ui/KeyHelp.svelte';
  import {
    storage, isReady, loadAllQuizzes, chooseFolder, reopenRememberedFolder, locationLabel
  } from '../storage/storage.svelte.js';
  import { findMissingMedia } from '../quiz/media-check.js';
  import { roundsWord, questionsWord, errorsWord } from '../format.js';

  let { onPlay, onEdit, onCreate, selectedFile = $bindable(null) } = $props();

  let entries = $state([]);
  let loading = $state(true);
  let loadError = $state('');
  let startRound = $state('');
  let folderError = $state('');

  let selected = $derived(entries.find((entry) => entry.fileName === selectedFile) || null);

  onMount(() => {
    if (isReady()) refresh();
  });

  async function pickFolder() {
    folderError = '';
    try {
      if (await chooseFolder()) refresh();
    } catch (error) {
      folderError = error.message;
    }
  }

  async function continueWithFolder() {
    folderError = '';
    try {
      await reopenRememberedFolder();
      refresh();
    } catch (error) {
      folderError = error.message;
    }
  }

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
        {#if isReady()}
          <button class="btn" onclick={refresh}>Načíst znovu</button>
          <button class="btn primary" onclick={onCreate}>Nový kvíz</button>
        {/if}
      </div>
    </header>

    {#if storage.mode === 'folder' && storage.folderStatus !== 'ready'}
      <section class="folder-setup">
        {#if storage.folderStatus === 'unsupported'}
          <h2>Otevři stránku v Chrome nebo Edge</h2>
          <p>Kvízy se ukládají do složky ve tvém počítači a to tenhle prohlížeč neumí. Funguje to v Google Chrome a Microsoft Edge.</p>
        {:else if storage.folderStatus === 'needs-permission'}
          <h2>Vítej zpátky</h2>
          <p>Kvízy máš ve složce <b>{storage.folderName}</b>. Prohlížeč se tě teď zeptá, jestli do ní aplikace smí.</p>
          <div class="folder-actions">
            <button class="btn primary" onclick={continueWithFolder}>Otevřít složku {storage.folderName}</button>
            <button class="btn" onclick={pickFolder}>Vybrat jinou složku</button>
          </div>
        {:else}
          <h2>Kam ukládat kvízy?</h2>
          <p>Kvízy, obrázky, zvuky i videa se ukládají do obyčejné složky v tvém počítači. Nikam se neodesílají, ani na internet.</p>
          <p>Vytvoř si třeba složku <b>Kvízy</b> v Dokumentech a vyber ji. Prohlížeč se zeptá, jestli do ní aplikace smí ukládat – potvrď to.</p>
          <div class="folder-actions">
            <button class="btn primary" onclick={pickFolder}>Vybrat složku</button>
          </div>
        {/if}
        {#if folderError}<p class="error-light">{folderError}</p>{/if}
      </section>
    {:else}
    {#if storage.mode === 'folder'}
      <p class="muted-light">Kvízy ze složky <b>{storage.folderName}</b> · <button class="link light" onclick={pickFolder}>změnit složku</button></p>
      {#if folderError}<p class="error-light">{folderError}</p>{/if}
    {:else}
      <p class="muted-light">Kvízy se načítají ze složky <b>quizzes/</b>. Vyber jeden a spusť ho, nebo ho uprav.</p>
    {/if}

    <div class="quiz-list" role="radiogroup" aria-label="Kvízy">
      {#if loading}
        <p class="message">Načítám kvízy…</p>
      {:else if loadError}
        <p class="message">{loadError}{#if storage.mode === 'server'} Běží server? Spusť <b>start.command</b> nebo <code>python3 server.py</code>.{/if}</p>
      {:else if entries.length === 0}
        <p class="message">Ve složce <b>{locationLabel()}</b> zatím není žádný kvíz. Vytvoř ho tlačítkem <b>Nový kvíz</b>.</p>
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
    {/if}

    <h2>Ovládání při kvízu</h2>
    <KeyHelp />

    <p class="muted-light">Arch pro týmy k vytištění: <a href="arch.html" target="_blank">arch.html</a> (A4, jeden arch na kolo)</p>
  </div>
</main>
