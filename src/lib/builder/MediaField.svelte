<script>
  import { useBuilder } from './store.svelte.js';
  import { uploadMedia, locationLabel } from '../storage/storage.svelte.js';

  let { label, value = $bindable(''), accept } = $props();

  const builder = useBuilder();
  let uploading = $state(false);
  let error = $state('');
  let dragging = $state(false);
  let input = $state();

  async function upload(file) {
    if (!file) return;
    uploading = true;
    error = '';
    try {
      value = await uploadMedia(builder.mediaFolder, file);
    } catch (uploadError) {
      error = uploadError.message;
    }
    uploading = false;
  }

  function pickFile(event) {
    upload(event.target.files[0]);
    event.target.value = '';
  }

  function handleDrop(event) {
    event.preventDefault();
    dragging = false;
    upload(event.dataTransfer.files[0]);
  }
</script>

<div class="field">
  <span class="field-label">{label}</span>
  <div
    class={['drop-zone', { dragging }]}
    role="group"
    aria-label={label}
    ondragover={(event) => { event.preventDefault(); dragging = true; }}
    ondragleave={() => (dragging = false)}
    ondrop={handleDrop}
  >
    {#if uploading}
      <span>Nahrávám…</span>
    {:else if value}
      <span class="file-name">{value}</span>
      <span class="drop-actions">
        <button class="link" onclick={() => input.click()}>Vyměnit</button>
        <button class="link" onclick={() => (value = '')}>Odebrat</button>
      </span>
    {:else}
      <span>Přetáhni sem soubor, nebo <button class="link" onclick={() => input.click()}>vyber z počítače</button></span>
    {/if}
  </div>
  <input type="file" {accept} hidden bind:this={input} onchange={pickFile} />
  {#if error}<p class="field-error">{error}</p>{/if}
  <p class="field-hint">Uloží se do {locationLabel()}/{builder.mediaFolder}/</p>
</div>
