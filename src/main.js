import { mount } from 'svelte';
import App from './App.svelte';
import { initStorage } from './lib/storage/storage.svelte.js';
import './app.css';
import './ui.css';

// The app needs to know where quizzes are stored before it shows anything.
initStorage().finally(() => {
  mount(App, { target: document.getElementById('app') });
});
