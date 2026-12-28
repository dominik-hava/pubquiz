<script>
  import { onMount } from 'svelte';
  import { provideBuilder } from './store.svelte.js';
  import { draftFromData } from './draft.js';
  import { loadQuizFile, saveQuizFile, locationLabel } from '../storage/storage.svelte.js';
  import Outline from './Outline.svelte';
  import Inspector from './Inspector.svelte';
  import Preview from './Preview.svelte';
  import ConfirmDialog from '../ui/ConfirmDialog.svelte';

  let { fileName = null, onClose } = $props();

  const builder = provideBuilder();
  let loadError = $state('');
  let saveMessage = $state('');
  let saveError = $state('');
  let saving = $state(false);
  let leaveDialogOpen = $state(false);
  let hadComments = $state(false);

  let errorCount = $derived(builder.model ? builder.model.errors.length : 0);

  function missingWord(count) {
    if (count === 1) return 'věc chybí';
    if (count >= 2 && count <= 4) return 'věci chybí';
    return 'věcí chybí';
  }

  onMount(async () => {
    if (!fileName) {
      builder.startNew();
      return;
    }
    const loaded = await loadQuizFile(fileName);
    if (!loaded.data) {
      loadError = loaded.errors.join(' ');
      return;
    }
    builder.open(fileName, draftFromData(loaded.data));
    hadComments = /^\s*#/m.test(loaded.text);
  });

  async function save() {
    if (saving) return;
    saving = true;
    saveError = '';
    try {
      await saveQuizFile(builder.fileName, builder.toml, { isNew: builder.isNew });
      builder.markSaved();
      hadComments = false;
      saveMessage = 'Uloženo';
      setTimeout(() => (saveMessage = ''), 2000);
    } catch (error) {
      saveError = error.message;
    }
    saving = false;
  }

  function close() {
    if (builder.dirty) {
      leaveDialogOpen = true;
    } else {
      onClose(builder.isNew ? null : builder.fileName);
    }
  }

  function handleKeyDown(event) {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      save();
    }
  }

  function warnBeforeUnload(event) {
    if (builder.dirty) event.preventDefault();
  }
</script>

<svelte:window onkeydown={handleKeyDown} onbeforeunload={warnBeforeUnload} />

<div class="builder">
  <header class="builder-bar">
    <button class="btn small" onclick={close}>← Zpět</button>
    <div class="builder-title">
      <strong>{builder.draft?.quiz.title || 'Kvíz bez názvu'}</strong>
      {#if builder.isNew}
        <label class="file-name-field">
          soubor {locationLabel()}/<input bind:value={builder.fileName} aria-label="Název souboru" />
        </label>
      {:else}
        <span class="muted">{locationLabel()}/{builder.fileName}</span>
      {/if}
    </div>
    <div class="builder-status">
      {#if errorCount > 0}
        <span class="status-error">{errorCount} {missingWord(errorCount)} ke spuštění</span>
      {:else if builder.draft}
        <span class="status-ok">Připraveno ke spuštění</span>
      {/if}
      {#if saveError}<span class="status-error">{saveError}</span>{/if}
      {#if saveMessage}<span class="status-ok">{saveMessage}</span>{/if}
      <button class="btn primary small" disabled={saving || !builder.draft || (!builder.dirty && !builder.isNew)} onclick={save}>
        {saving ? 'Ukládám…' : 'Uložit'}
      </button>
    </div>
  </header>

  {#if hadComments && builder.dirty}
    <p class="builder-note">Soubor obsahuje komentáře (řádky s #). Po uložení z editoru zmizí, obsah kvízu zůstane.</p>
  {/if}

  {#if loadError}
    <p class="builder-message">Kvíz nejde otevřít: {loadError}</p>
  {:else if builder.draft}
    <div class="builder-body">
      <Outline />
      <Preview />
      <Inspector />
    </div>
  {/if}
</div>

<ConfirmDialog
  bind:open={leaveDialogOpen}
  title="Odejít bez uložení?"
  message="Změny od posledního uložení se ztratí."
  cancelLabel="Zůstat"
  confirmLabel="Odejít bez uložení"
  onConfirm={() => onClose(builder.isNew ? null : builder.fileName)}
/>
