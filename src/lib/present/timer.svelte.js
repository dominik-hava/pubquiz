const HOLD_MS = 3000;
const HIDE_AFTER_DONE_MS = 3000;
const VANISH_MS = 400;
const NUDGE_MS = 300;

/*
 * Countdown for the presenter. T starts it; holding T for 3 s cancels it.
 * While it runs, slides can't be changed. At zero it beeps, blinks and disappears.
 * `big` is set when it runs on the hand-in slide, where the large ring shows it instead of the small one.
 */
export class Timer {
  running = $state(false);
  visible = $state(false);
  big = $state(false);
  holding = $state(false);
  done = $state(false);
  vanishing = $state(false);
  nudging = $state(false);
  total = $state(60);
  left = $state(60);

  #endsAt = 0;
  #frame = 0;
  #holdTimeout = 0;
  #hideTimeout = 0;
  #audio = null;

  start(seconds, { big = false } = {}) {
    this.#unlockAudio();
    clearTimeout(this.#hideTimeout);
    this.total = seconds;
    this.left = seconds;
    this.big = big;
    this.done = false;
    this.vanishing = false;
    this.visible = true;
    this.running = true;
    this.#endsAt = performance.now() + seconds * 1000;
    this.#tick();
  }

  #tick() {
    if (!this.running) return;
    this.left = Math.max(0, (this.#endsAt - performance.now()) / 1000);
    if (this.left <= 0) {
      this.#finish();
      return;
    }
    this.#frame = requestAnimationFrame(() => this.#tick());
  }

  #finish() {
    this.running = false;
    this.releaseHold();
    this.done = true;
    this.#beep();
    this.#hideTimeout = setTimeout(() => this.hide(), HIDE_AFTER_DONE_MS);
  }

  cancel() {
    this.running = false;
    this.holding = false;
    cancelAnimationFrame(this.#frame);
    this.vanishing = true;
    this.#hideTimeout = setTimeout(() => this.hide(), VANISH_MS);
  }

  hide() {
    this.visible = false;
    this.vanishing = false;
    this.done = false;
    this.big = false;
  }

  beginHold() {
    if (!this.running || this.holding) return;
    this.holding = true;
    this.#holdTimeout = setTimeout(() => this.cancel(), HOLD_MS);
  }

  releaseHold() {
    clearTimeout(this.#holdTimeout);
    this.holding = false;
  }

  nudge() {
    this.nudging = false;
    requestAnimationFrame(() => {
      this.nudging = true;
      setTimeout(() => (this.nudging = false), NUDGE_MS);
    });
  }

  reset() {
    this.running = false;
    this.releaseHold();
    cancelAnimationFrame(this.#frame);
    clearTimeout(this.#hideTimeout);
    this.hide();
  }

  // Browsers only allow sound after a key press, so the audio context is created on start.
  #unlockAudio() {
    if (this.#audio) return;
    try {
      this.#audio = new AudioContext();
    } catch {
      this.#audio = null;
    }
  }

  #beep() {
    const context = this.#audio;
    if (!context) return;
    for (const delay of [0, 0.28]) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.frequency.value = 880;
      oscillator.connect(gain);
      gain.connect(context.destination);
      const time = context.currentTime + delay;
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.exponentialRampToValueAtTime(0.3, time + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.22);
      oscillator.start(time);
      oscillator.stop(time + 0.24);
    }
  }
}
