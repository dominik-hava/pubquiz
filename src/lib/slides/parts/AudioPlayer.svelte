<script>
  import { onMount, untrack } from 'svelte';
  import { formatTime } from '../../format.js';
  import { mediaUrl } from '../../storage/storage.svelte.js';
  import { useMediaControl } from '../../present/media-control.js';
  import { Clip } from './clip.svelte.js';

  let { file, start = 0, end = 0 } = $props();

  const WAVEFORM = [35, 60, 90, 50, 75, 100, 55, 80, 40, 70, 95, 60, 45, 85, 50, 70, 30, 65, 90, 50, 75, 40, 60, 85, 55, 35, 70, 50, 90, 45, 60, 80, 40, 55, 75, 35, 60, 50, 70, 40, 80, 50, 65, 35];
  const clip = untrack(() => new Clip(start, end));
  const mediaControl = useMediaControl();

  onMount(() => {
    if (mediaControl) return mediaControl.register(clip);
  });

  let timeLabel = $derived.by(() => {
    if (!file) return 'Zatím bez zvuku';
    if (clip.missing) return 'soubor nenalezen';
    return `${formatTime(clip.elapsed)} / ${formatTime(clip.length)}`;
  });
</script>

<div class={["player", { "media-playing": !clip.paused }]}>
  {#if file}
    <audio
      src={mediaUrl(file)}
      preload="auto"
      bind:this={clip.element}
      bind:currentTime={clip.currentTime}
      bind:duration={clip.duration}
      bind:paused={clip.paused}
      onloadedmetadata={() => clip.onLoaded()}
      ontimeupdate={() => clip.onTimeUpdate()}
      onended={() => clip.onEnded()}
      onerror={() => (clip.missing = true)}
    ></audio>
  {/if}
  <button class="play-button" aria-label="Přehrát" onclick={() => clip.toggle()}>
    {#if clip.paused}
      <svg aria-hidden="true" width="60" height="60" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="#1D3A2B" /></svg>
    {:else}
      <svg aria-hidden="true" width="56" height="56" viewBox="0 0 24 24"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="#1D3A2B" /></svg>
    {/if}
  </button>
  <div class="waveform">
    {#each WAVEFORM as height, index}
      <i style="height: {height}px" class={{ on: index / WAVEFORM.length < clip.played }}></i>
    {/each}
  </div>
  <span class="media-time">{timeLabel}</span>
</div>
