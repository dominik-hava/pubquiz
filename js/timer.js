/**
 * Countdown ring.
 *
 *  - start(host, seconds)  adds a small ring to the card's corner (or uses the big ring on the hand-in slide)
 *  - holding T fills the ring with gold from the inside; after HOLD_MS the timer is cancelled and disappears
 *  - at zero: short beep, the ring blinks and then disappears
 *  - while it runs, `isRunning` is true and the presenter blocks slide changes
 */
(function (PQ) {
  'use strict';

  const { formatTime } = PQ.util;
  const HOLD_MS = 3000;
  const HIDE_AFTER_DONE_MS = 3000;
  const CIRCUMFERENCE = 2 * Math.PI * 42; // ring radius in the 100×100 SVG

  function ringHtml(big) {
    return `<div class="ring${big ? ' big' : ''}">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle class="track" cx="50" cy="50" r="42"/>
        <circle class="progress" cx="50" cy="50" r="42" stroke-dasharray="${CIRCUMFERENCE.toFixed(1)}" stroke-dashoffset="0"/>
        <circle class="hold-fill" cx="50" cy="50" r="36"/>
      </svg>
      <span class="time"></span>
    </div>`;
  }

  class Timer {
    constructor() {
      this.ring = null;
      this.isRunning = false;
      this.isHolding = false;
      this.total = 0;
      this.endsAt = 0;
      this.frame = 0;
      this.holdTimeout = 0;
      this.audio = null;
    }

    /** Draws the big ring into the hand-in slide (not running yet). */
    mountBig(slot, seconds) {
      slot.outerHTML = ringHtml(true);
      this.ring = null;
      const ring = document.querySelector('.ring.big');
      this.draw(ring, seconds, seconds);
    }

    /** @param {HTMLElement} card  card of the current slide @param {number} seconds */
    start(card, seconds) {
      this.unlockAudio();
      let ring = card.querySelector('.ring.big');
      if (!ring) {
        card.insertAdjacentHTML('beforeend', ringHtml(false));
        ring = card.lastElementChild;
      }
      ring.classList.remove('done', 'vanish', 'holding');
      this.ring = ring;
      this.total = seconds;
      this.endsAt = performance.now() + seconds * 1000;
      this.isRunning = true;
      this.tick();
    }

    tick() {
      if (!this.isRunning) return;
      const left = (this.endsAt - performance.now()) / 1000;
      this.draw(this.ring, left, this.total);
      if (left <= 0) return this.finish();
      this.frame = requestAnimationFrame(() => this.tick());
    }

    draw(ring, secondsLeft, total) {
      ring.querySelector('.time').textContent = formatTime(Math.ceil(Math.max(0, secondsLeft)));
      const offset = CIRCUMFERENCE * (1 - Math.max(0, secondsLeft) / total);
      ring.querySelector('.progress').setAttribute('stroke-dashoffset', offset.toFixed(1));
    }

    finish() {
      this.isRunning = false;
      this.releaseHold();
      this.beep();
      const ring = this.ring;
      ring.classList.add('done');
      if (!ring.classList.contains('big')) setTimeout(() => ring.isConnected && ring.remove(), HIDE_AFTER_DONE_MS);
    }

    cancel() {
      this.isRunning = false;
      cancelAnimationFrame(this.frame);
      const ring = this.ring;
      if (!ring) return;
      ring.classList.remove('holding');
      if (ring.classList.contains('big')) { this.draw(ring, this.total, this.total); return; }
      ring.classList.add('vanish');
      setTimeout(() => ring.isConnected && ring.remove(), 400);
    }

    /** T pressed down while running: start filling; cancel when held long enough. */
    beginHold() {
      if (!this.isRunning || this.isHolding) return;
      this.isHolding = true;
      this.ring.classList.add('holding');
      this.holdTimeout = setTimeout(() => { this.isHolding = false; this.cancel(); }, HOLD_MS);
    }

    /** T released (or window lost focus) before the hold finished: nothing happens. */
    releaseHold() {
      clearTimeout(this.holdTimeout);
      if (this.isHolding && this.ring) this.ring.classList.remove('holding');
      this.isHolding = false;
    }

    /** Short pulse when someone tries to change slides while the timer runs. */
    nudge() {
      if (!this.ring) return;
      this.ring.classList.remove('nudge');
      void this.ring.offsetWidth; // restart the CSS animation
      this.ring.classList.add('nudge');
    }

    /** Browsers only allow sound after a key press, so create the audio context on start. */
    unlockAudio() {
      if (this.audio) return;
      try { this.audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.audio = null; }
    }

    beep() {
      const ctx = this.audio;
      if (!ctx) return;
      [0, 0.28].forEach((delay) => {
        const osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.frequency.value = 880;
        osc.connect(gain); gain.connect(ctx.destination);
        const t = ctx.currentTime + delay;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.3, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
        osc.start(t); osc.stop(t + 0.24);
      });
    }

    /** Stop everything without animation (used when leaving the quiz). */
    reset() {
      this.releaseHold();
      this.isRunning = false;
      cancelAnimationFrame(this.frame);
      this.ring = null;
    }
  }

  PQ.Timer = Timer;
})(window.PubQuiz);
