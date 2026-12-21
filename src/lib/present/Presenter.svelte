<script>
  import { onMount, untrack } from 'svelte';
  import Slide from '../slides/Slide.svelte';
  import ConfirmDialog from '../ui/ConfirmDialog.svelte';
  import KeyHelp from '../ui/KeyHelp.svelte';
  import { buildSlides } from '../quiz/slides.js';
  import { Timer } from './timer.svelte.js';
  import { provideMediaControl } from './media-control.js';
  import { toggleFullscreen } from '../ui/fullscreen.js';

  let { quiz, startRound = null, onQuit } = $props();

  const STAGE_WIDTH = 1920;
  const STAGE_HEIGHT = 1080;
  const KEYS = {
    next: ['ArrowRight', 'ArrowDown', 'PageDown'],
    previous: ['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'],
    timer: ['t', 'T'],
    quit: ['Escape', 'q', 'Q'],
    fullscreen: ['f', 'F'],
    zoom: ['Enter'],
    help: ['?']
  };

  // A started quiz does not change, so the slides are built once.
  const { slides, roundStarts } = untrack(() => buildSlides(quiz));
  const timer = new Timer();
  const media = provideMediaControl();

  let index = $state(untrack(() => (startRound === null ? 0 : roundStarts[startRound])));
  let revealed = $state(0);
  let scale = $state(1);
  let zoomedImage = $state(null);
  let quitDialogOpen = $state(false);
  let helpOpen = $state(false);
  let stage = $state();
  let pointerVisible = $state(false);
  let pointerTimeout = 0;

  function showPointer() {
    pointerVisible = true;
    clearTimeout(pointerTimeout);
    pointerTimeout = setTimeout(() => (pointerVisible = false), 1500);
  }

  let slide = $derived(slides[index]);
  let answerHidden = $derived(revealed < (slide.revealSteps || 0));

  onMount(() => {
    fitToScreen();
    return () => timer.reset();
  });

  function fitToScreen() {
    scale = Math.min(window.innerWidth / STAGE_WIDTH, window.innerHeight / STAGE_HEIGHT);
  }

  function show(newIndex, newRevealed = 0) {
    if (newIndex < 0 || newIndex >= slides.length) return;
    media.stop();
    zoomedImage = null;
    index = newIndex;
    revealed = newRevealed;
  }

  function next() {
    if (answerHidden) {
      revealed += 1;
      return;
    }
    show(index + 1);
  }

  function previous() {
    if (revealed > 0) {
      revealed -= 1;
      return;
    }
    const previousSlide = slides[index - 1];
    if (previousSlide) show(index - 1, previousSlide.revealSteps || 0);
  }

  function timerSeconds() {
    if (slide.kind === 'handin') return quiz.handinTimer;
    if (slide.question) return slide.question.timer;
    return quiz.timer;
  }

  function toggleZoom() {
    if (zoomedImage) {
      zoomedImage = null;
      return;
    }
    const image = stage.querySelector('.frame img');
    if (image) zoomedImage = image.getAttribute('src');
  }

  function quit() {
    timer.reset();
    media.stop();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    onQuit();
  }

  function handleKeyDown(event) {
    if (quitDialogOpen || event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key;

    if (KEYS.timer.includes(key)) {
      event.preventDefault();
      if (event.repeat) return;
      if (timer.running) {
        timer.beginHold();
      } else {
        timer.start(timerSeconds(), { big: slide.kind === 'handin' });
      }
      return;
    }

    if (key === ' ') {
      event.preventDefault();
      if (media.toggle()) return;
      if (timer.running) {
        timer.nudge();
      } else {
        next();
      }
      return;
    }

    if (KEYS.next.includes(key) || KEYS.previous.includes(key)) {
      event.preventDefault();
      if (timer.running) {
        timer.nudge();
        return;
      }
      if (KEYS.next.includes(key)) {
        next();
      } else {
        previous();
      }
      return;
    }

    if (KEYS.zoom.includes(key)) {
      event.preventDefault();
      toggleZoom();
    } else if (KEYS.fullscreen.includes(key)) {
      toggleFullscreen();
    } else if (KEYS.help.includes(key)) {
      helpOpen = !helpOpen;
    } else if (KEYS.quit.includes(key)) {
      event.preventDefault();
      if (key === 'Escape' && zoomedImage) {
        zoomedImage = null;
        return;
      }
      quitDialogOpen = true;
    }
  }

  function handleKeyUp(event) {
    if (KEYS.timer.includes(event.key)) timer.releaseHold();
  }

</script>

<svelte:window onmousemove={showPointer} onresize={fitToScreen} onkeydown={handleKeyDown} onkeyup={handleKeyUp} onblur={() => timer.releaseHold()} />

<div class={["presenter", { "pointer-visible": pointerVisible || quitDialogOpen }]}>
  <div class="stage" bind:this={stage} style="transform: translate(-50%, -50%) scale({scale})">
    {#key index}
      <div class={["slide-holder", { "answer-hidden": answerHidden }]}>
        <Slide {slide} {quiz} {timer} />
      </div>
    {/key}
    {#if zoomedImage}
      <div class="zoom"><img src={zoomedImage} alt="" /></div>
    {/if}
  </div>
</div>

{#if helpOpen}
  <div class="help-overlay"><KeyHelp /></div>
{/if}

<ConfirmDialog
  bind:open={quitDialogOpen}
  title="Ukončit kvíz?"
  message="Vrátíš se na úvodní obrazovku. Potvrdit jde jen kliknutím myší."
  cancelLabel="Ne, pokračovat"
  confirmLabel="Ano, ukončit"
  onConfirm={quit}
/>
