import { buildSlides } from './slides.js';
import { renderSlide } from './views.js';
import { MediaPlayer } from './media-player.js';
import { Timer } from './timer.js';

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

export function toggleFullscreen() {
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  } else {
    document.documentElement.requestFullscreen().catch(() => {});
  }
}

export class Presenter {
  constructor({ stage, dialog, help, onQuit }) {
    this.stage = stage;
    this.dialog = dialog;
    this.help = help;
    this.onQuit = onQuit;
    this.timer = new Timer();
    this.media = null;
    this.quiz = null;
    this.slides = [];
    this.index = 0;
    this.revealed = 0;

    document.addEventListener('keydown', (event) => this.onKeyDown(event));
    document.addEventListener('keyup', (event) => {
      if (KEYS.timer.includes(event.key)) this.timer.releaseHold();
    });
    window.addEventListener('blur', () => this.timer.releaseHold());
    window.addEventListener('resize', () => this.fitToScreen());
  }

  get isActive() {
    return document.body.classList.contains('presenting');
  }

  get slide() {
    return this.slides[this.index];
  }

  get slideElement() {
    return this.stage.firstElementChild;
  }

  start(quiz, startSlide = 0) {
    this.quiz = quiz;
    this.slides = buildSlides(quiz);
    document.body.classList.add('presenting');
    this.fitToScreen();
    this.show(Math.min(startSlide, this.slides.length - 1));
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
    const scale = Math.min(window.innerWidth / STAGE_WIDTH, window.innerHeight / STAGE_HEIGHT);
    this.stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
  }

  show(index, revealed = 0) {
    if (index < 0 || index >= this.slides.length) return;
    if (this.media) this.media.stop();

    this.index = index;
    this.revealed = revealed;
    this.stage.innerHTML = renderSlide(this.slide, this.quiz);
    this.updateReveal();

    const timerSlot = this.slideElement.querySelector('.timer-slot');
    if (timerSlot) this.timer.mountBig(timerSlot, this.quiz.handinTimer);

    const question = this.slide.question;
    const clip = { start: question ? question.start : 0, end: question ? question.end : 0 };
    this.media = new MediaPlayer(this.slideElement, clip);
  }

  next() {
    if (this.revealed < this.revealStepsOf(this.slide)) {
      this.revealed += 1;
      this.updateReveal();
      return;
    }
    this.show(this.index + 1);
  }

  previous() {
    if (this.revealed > 0) {
      this.revealed -= 1;
      this.updateReveal();
      return;
    }
    const previousSlide = this.slides[this.index - 1];
    if (previousSlide) this.show(this.index - 1, this.revealStepsOf(previousSlide));
  }

  revealStepsOf(slide) {
    return slide.revealSteps || 0;
  }

  updateReveal() {
    const answerHidden = this.revealed < this.revealStepsOf(this.slide);
    this.slideElement.classList.toggle('answer-hidden', answerHidden);
  }

  timerSeconds() {
    if (this.slide.kind === 'handin') return this.quiz.handinTimer;
    if (this.slide.question) return this.slide.question.timer;
    return this.quiz.timer;
  }

  toggleZoom() {
    if (this.closeZoom()) return;
    const image = this.slideElement.querySelector('.frame img');
    if (!image) return;
    const zoom = document.createElement('div');
    zoom.className = 'zoom';
    zoom.appendChild(image.cloneNode());
    this.slideElement.appendChild(zoom);
  }

  closeZoom() {
    const zoom = this.slideElement ? this.slideElement.querySelector('.zoom') : null;
    if (zoom) zoom.remove();
    return Boolean(zoom);
  }

  onKeyDown(event) {
    if (!this.isActive || event.metaKey || event.ctrlKey || event.altKey) return;
    if (this.dialog.isOpen) {
      this.dialog.handleKey(event);
      return;
    }

    const key = event.key;
    const timerRunning = this.timer.isRunning;

    if (KEYS.timer.includes(key)) {
      event.preventDefault();
      if (event.repeat) return;
      if (timerRunning) {
        this.timer.beginHold();
      } else {
        this.timer.start(this.slideElement.querySelector('.card'), this.timerSeconds());
      }
      return;
    }

    if (key === ' ') {
      event.preventDefault();
      if (this.media.hasMedia) {
        this.media.toggle();
      } else if (timerRunning) {
        this.timer.nudge();
      } else {
        this.next();
      }
      return;
    }

    if (KEYS.next.includes(key) || KEYS.previous.includes(key)) {
      event.preventDefault();
      if (timerRunning) {
        this.timer.nudge();
        return;
      }
      this.closeZoom();
      if (KEYS.next.includes(key)) {
        this.next();
      } else {
        this.previous();
      }
      return;
    }

    if (KEYS.zoom.includes(key)) {
      event.preventDefault();
      this.toggleZoom();
    } else if (KEYS.fullscreen.includes(key)) {
      toggleFullscreen();
    } else if (KEYS.help.includes(key)) {
      this.help.hidden = !this.help.hidden;
    } else if (KEYS.quit.includes(key)) {
      event.preventDefault();
      if (key === 'Escape' && this.closeZoom()) return;
      this.dialog.open(() => this.quit());
    }
  }
}
