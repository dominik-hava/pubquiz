<script>
  // Confirming needs a real mouse click; Esc, Enter and Space mean "no".
  let { open = $bindable(false), title, message, confirmLabel, cancelLabel = 'Zrušit', onConfirm } = $props();

  let cancelButton = $state();

  $effect(() => {
    if (open && cancelButton) cancelButton.focus();
  });

  function confirm(event) {
    if (event.detail === 0) return;
    open = false;
    onConfirm();
  }

  function handleKey(event) {
    if (!open) return;
    event.preventDefault();
    event.stopPropagation();
    if (['Escape', 'Enter', ' '].includes(event.key)) open = false;
  }
</script>

<svelte:window onkeydowncapture={handleKey} />

{#if open}
  <div class="dialog-backdrop" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
    <div class="dialog">
      <h2 id="dialog-title">{title}</h2>
      <p>{message}</p>
      <div class="dialog-buttons">
        <button class="btn plain" bind:this={cancelButton} onclick={() => (open = false)}>{cancelLabel}</button>
        <button class="btn primary" onclick={confirm}>{confirmLabel}</button>
      </div>
    </div>
  </div>
{/if}
