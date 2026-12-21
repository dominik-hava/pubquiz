<script>
  import Home from './lib/home/Home.svelte';
  import Presenter from './lib/present/Presenter.svelte';
  import Builder from './lib/builder/Builder.svelte';
  import { enterFullscreen } from './lib/ui/fullscreen.js';

  // view: 'home' | 'present' | 'builder'
  let view = $state('home');
  let selectedFile = $state(null);
  let playing = $state(null);
  let editingFile = $state(null);

  function play(quiz, startRound) {
    playing = { quiz, startRound };
    view = 'present';
    enterFullscreen();
  }

  function edit(fileName) {
    editingFile = fileName;
    view = 'builder';
  }

  function create() {
    editingFile = null;
    view = 'builder';
  }

  function closeBuilder(savedFile) {
    if (savedFile) selectedFile = savedFile;
    view = 'home';
  }
</script>

{#if view === 'present'}
  <Presenter quiz={playing.quiz} startRound={playing.startRound} onQuit={() => (view = 'home')} />
{:else if view === 'builder'}
  <Builder fileName={editingFile} onClose={closeBuilder} />
{:else}
  <Home bind:selectedFile onPlay={play} onEdit={edit} onCreate={create} />
{/if}
