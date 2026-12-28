<script>
  import { onMount, untrack } from 'svelte';
  import { formatTime } from '../../format.js';
  import { mediaUrl } from '../../storage/storage.svelte.js';
  import { useMediaControl } from '../../present/media-control.js';
  import { Clip } from './clip.svelte.js';

  let { kind, file, start = 0, end = 0 } = $props();

  const clip = untrack(() => new Clip(start, end));
  const mediaControl = useMediaControl();
  let imageMissing = $state(false);

  onMount(() => {
    if (kind === 'video' && mediaControl) return mediaControl.register(clip);
  });
</script>

{#if kind === 'image'}
  <div class="frame">
    {#if !file || imageMissing}
      <span class="missing">{file ? `Obrázek „${file}“ nebyl nalezen` : 'Zatím bez obrázku'}</span>
    {:else}
      <img src={mediaUrl(file)} alt="" onerror={() => (imageMissing = true)} />
    {/if}
  </div>
{:else}
  <div class={["frame video", { "media-playing": !clip.paused }]}>
    {#if !file || clip.missing}
      <span class="missing">{file ? `Video „${file}“ nebylo nalezeno` : 'Zatím bez videa'}</span>
    {:else}
      <!-- svelte-ignore a11y_media_has_caption -->
      <video
        src={mediaUrl(file)}
        preload="auto"
        playsinline
        bind:this={clip.element}
        bind:currentTime={clip.currentTime}
        bind:duration={clip.duration}
        bind:paused={clip.paused}
        onloadedmetadata={() => clip.onLoaded()}
        ontimeupdate={() => clip.onTimeUpdate()}
        onended={() => clip.onEnded()}
        onerror={() => (clip.missing = true)}
        onclick={() => clip.toggle()}
      ></video>
      <button class="video-play" aria-label="Přehrát" onclick={() => clip.toggle()}>
        <svg aria-hidden="true" width="70" height="70" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="#E9B949" /></svg>
      </button>
      <div class="video-bar">
        <div class="track"><div class="fill" style="width: {clip.played * 100}%"></div></div>
        <span class="media-time">{formatTime(clip.elapsed)} / {formatTime(clip.length)}</span>
      </div>
    {/if}
  </div>
{/if}
