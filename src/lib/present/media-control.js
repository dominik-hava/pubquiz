import { getContext, setContext } from 'svelte';

// Lets the presenter play/pause the audio or video on the current slide with the space bar.
const KEY = Symbol('media-control');

export function provideMediaControl() {
  const control = {
    active: null,
    register(player) {
      control.active = player;
      return () => {
        if (control.active === player) control.active = null;
      };
    },
    toggle() {
      if (!control.active) return false;
      control.active.toggle();
      return true;
    },
    stop() {
      if (control.active) control.active.stop();
    }
  };
  setContext(KEY, control);
  return control;
}

export function useMediaControl() {
  return getContext(KEY) || null;
}
