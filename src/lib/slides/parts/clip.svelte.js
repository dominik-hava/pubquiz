// Shared logic for audio and video: plays only start…end and reports progress.
export class Clip {
  element = $state(null);
  currentTime = $state(0);
  duration = $state(0);
  paused = $state(true);
  missing = $state(false);

  constructor(start = 0, end = 0) {
    this.start = start;
    this.end = end;
  }

  get length() {
    const end = this.end || this.duration || 0;
    return Math.max(0, end - this.start);
  }

  get played() {
    if (!this.length) return 0;
    return Math.min(1, Math.max(0, (this.currentTime - this.start) / this.length));
  }

  get elapsed() {
    return Math.max(0, this.currentTime - this.start);
  }

  onLoaded() {
    if (this.start) this.element.currentTime = this.start;
  }

  onTimeUpdate() {
    if (this.end && this.currentTime >= this.end) {
      this.element.pause();
      this.element.currentTime = this.start;
    }
  }

  onEnded() {
    this.element.currentTime = this.start;
  }

  toggle() {
    if (!this.element || this.missing) return;
    if (this.element.paused) {
      this.element.play().catch(() => {});
    } else {
      this.element.pause();
    }
  }

  stop() {
    if (this.element) this.element.pause();
  }
}
