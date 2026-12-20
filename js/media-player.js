/**
 * Connects the audio / video element on the current slide to its play button,
 * progress bar and time label, and plays only the start…end part of the file.
 * Missing files are replaced by the message in the element's data-missing attribute.
 */
(function (PQ) {
  'use strict';

  const { formatTime } = PQ.util;

  class MediaPlayer {
    /** @param {HTMLElement} slideEl  @param {{start:number,end:number}} clip */
    constructor(slideEl, clip) {
      this.slideEl = slideEl;
      this.el = slideEl.querySelector('audio, video');
      this.start = clip.start || 0;
      this.end = clip.end || 0;
      this.watchMissingImages();
      if (this.el) this.wire();
    }

    get hasMedia() { return Boolean(this.el); }

    wire() {
      const el = this.el;
      const card = this.slideEl.querySelector('.card');
      this.bars = [...this.slideEl.querySelectorAll('.waveform i')];
      this.timeLabel = this.slideEl.querySelector('.media-time');
      this.fill = this.slideEl.querySelector('.video-bar .fill');

      el.addEventListener('loadedmetadata', () => { if (this.start) el.currentTime = this.start; this.update(); });
      el.addEventListener('timeupdate', () => this.update());
      el.addEventListener('play', () => card.classList.add('media-playing'));
      el.addEventListener('pause', () => card.classList.remove('media-playing'));
      el.addEventListener('ended', () => { el.currentTime = this.start; });
      el.addEventListener('error', () => this.showMissing(el));

      const button = this.slideEl.querySelector('.play-button, .video-play');
      if (button) button.addEventListener('click', () => this.toggle());
      if (el.tagName === 'VIDEO') el.addEventListener('click', () => this.toggle());
    }

    /** Length of the clip in seconds (whole file when no end is set). */
    get clipLength() { return Math.max(0, (this.end || this.el.duration || 0) - this.start); }

    update() {
      const el = this.el;
      if (this.end && el.currentTime >= this.end) { el.pause(); el.currentTime = this.start; }
      const length = this.clipLength;
      const played = length ? Math.min(1, Math.max(0, (el.currentTime - this.start) / length)) : 0;
      this.bars.forEach((bar, i) => bar.classList.toggle('on', i / this.bars.length < played));
      if (this.fill) this.fill.style.width = `${played * 100}%`;
      if (this.timeLabel) this.timeLabel.textContent = `${formatTime(el.currentTime - this.start)} / ${formatTime(length)}`;
    }

    toggle() {
      if (!this.el) return;
      if (this.el.paused) this.el.play().catch(() => {});
      else this.el.pause();
    }

    stop() { if (this.el) this.el.pause(); }

    showMissing(el) {
      const message = el.dataset.missing || 'Soubor nebyl nalezen';
      if (el.tagName === 'AUDIO') { if (this.timeLabel) this.timeLabel.textContent = message; return; }
      el.closest('.frame').innerHTML = `<span class="missing">${PQ.util.escapeHtml(message)}</span>`;
      this.el = null;
    }

    watchMissingImages() {
      this.slideEl.querySelectorAll('img[data-missing]').forEach((img) => {
        img.addEventListener('error', () => {
          img.closest('.frame').innerHTML = `<span class="missing">${PQ.util.escapeHtml(img.dataset.missing)}</span>`;
        });
      });
    }
  }

  PQ.MediaPlayer = MediaPlayer;
})(window.PubQuiz);
