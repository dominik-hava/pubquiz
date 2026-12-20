/**
 * Runs the presentation: shows slides on the 1920×1080 stage, scales it to the screen,
 * handles keys, answer reveals, media, the timer and the quit dialog.
 */
(function (PQ) {
  'use strict';

  const STAGE_WIDTH = 1920, STAGE_HEIGHT = 1080;

  const KEYS = {
    next: ['ArrowRight', 'ArrowDown', 'PageDown'],
    previous: ['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'],
    timer: ['t', 'T'],
    quit: ['Escape', 'q', 'Q'],
    fullscreen: ['f', 'F'],
    zoom: ['Enter'],
    help: ['?']
  };

  class Presenter {
    constructor({ stage, dialog, help, onQuit }) {
      this.stage = stage;
      this.dialog = dialog;
      this.help = help;
      this.onQuit = onQuit;
      this.timer = new PQ.Timer();
      this.media = null;
      this.quiz = null;
      this.slides = [];
      this.index = 0;
      this.revealed = 0;   // answer reveal steps done on the current slide

      document.addEventListener('keydown', (e) => this.onKeyDown(e));
      document.addEventListener('keyup', (e) => { if (KEYS.timer.includes(e.key)) this.timer.releaseHold(); });
      window.addEventListener('blur', () => this.timer.releaseHold());
      window.addEventListener('resize', () => this.fitToScreen());
    }

    get isActive() { return document.body.classList.contains('presenting'); }
    get slide() { return this.slides[this.index]; }
    get slideEl() { return this.stage.firstElementChild; }

    start(quiz, startIndex = 0) {
      this.quiz = quiz;
      this.slides = PQ.buildSlides(quiz);
      document.body.classList.add('presenting');
      this.fitToScreen();
      this.show(Math.min(startIndex, this.slides.length - 1));
    }

    quit() {
      this.timer.reset();
      if (this.media) this.media.stop();
      this.stage.innerHTML = '';
      document.body.classList.remove('presenting');
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      this.onQuit();
    }

    fitToScreen() {
      const scale = Math.min(innerWidth / STAGE_WIDTH, innerHeight / STAGE_HEIGHT);
      this.stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
    }

    /* ── Navigation ─────────────────────────────────────── */

    show(index, revealed = 0) {
      if (index < 0 || index >= this.slides.length) return;
      if (this.media) this.media.stop();
      this.index = index;
      this.revealed = revealed;
      this.stage.innerHTML = PQ.renderSlide(this.slide, this.quiz);
      this.applyReveal();

      const slot = this.slideEl.querySelector('.timer-slot');
      if (slot) this.timer.mountBig(slot, this.quiz.handinTimer);

      const q = this.slide.question;
      this.media = new PQ.MediaPlayer(this.slideEl, { start: q && q.start, end: q && q.end });
    }

    next() {
      if (this.revealed < (this.slide.revealSteps || 0)) { this.revealed++; this.applyReveal(); return; }
      this.show(this.index + 1);
    }

    previous() {
      if (this.revealed > 0) { this.revealed--; this.applyReveal(); return; }
      const before = this.slides[this.index - 1];
      this.show(this.index - 1, before ? before.revealSteps || 0 : 0);
    }

    /** Answer slides start with the answer hidden; one press shows it. */
    applyReveal() {
      const hidden = this.revealed < (this.slide.revealSteps || 0);
      this.slideEl.classList.toggle('answer-hidden', hidden);
    }

    /* ── Timer ──────────────────────────────────────────── */

    timerSeconds() {
      if (this.slide.kind === 'handin') return this.quiz.handinTimer;
      return (this.slide.question && this.slide.question.timer) || this.quiz.timer;
    }

    /* ── Image zoom ─────────────────────────────────────── */

    toggleZoom() {
      const open = this.slideEl.querySelector('.zoom');
      if (open) { open.remove(); return; }
      const img = this.slideEl.querySelector('.frame img');
      if (!img) return;
      const zoom = document.createElement('div');
      zoom.className = 'zoom';
      zoom.appendChild(img.cloneNode());
      this.slideEl.appendChild(zoom);
    }

    closeZoom() {
      const open = this.slideEl && this.slideEl.querySelector('.zoom');
      if (open) open.remove();
      return Boolean(open);
    }

    /* ── Keys ───────────────────────────────────────────── */

    onKeyDown(e) {
      if (!this.isActive || e.metaKey || e.ctrlKey || e.altKey) return;
      if (this.dialog.isOpen) return this.dialog.handleKey(e);
      const key = e.key;
      const timerLocked = this.timer.isRunning;

      if (KEYS.timer.includes(key)) {
        e.preventDefault();
        if (e.repeat) return;
        if (timerLocked) this.timer.beginHold();
        else this.timer.start(this.slideEl.querySelector('.card'), this.timerSeconds());
        return;
      }

      if (key === ' ') {
        e.preventDefault();
        if (this.media.hasMedia) return this.media.toggle();
        return timerLocked ? this.timer.nudge() : this.next();
      }

      if (KEYS.next.includes(key) || KEYS.previous.includes(key)) {
        e.preventDefault();
        if (timerLocked) return this.timer.nudge();
        this.closeZoom();
        return KEYS.next.includes(key) ? this.next() : this.previous();
      }

      if (KEYS.zoom.includes(key)) { e.preventDefault(); return this.toggleZoom(); }
      if (KEYS.fullscreen.includes(key)) return toggleFullscreen();
      if (KEYS.help.includes(key)) { this.help.hidden = !this.help.hidden; return; }

      if (KEYS.quit.includes(key)) {
        e.preventDefault();
        if (key === 'Escape' && this.closeZoom()) return;
        this.dialog.open(() => this.quit());
      }
    }
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen().catch(() => {});
  }

  Presenter.toggleFullscreen = toggleFullscreen;
  PQ.Presenter = Presenter;
})(window.PubQuiz);
