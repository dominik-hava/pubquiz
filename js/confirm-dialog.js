export class ConfirmDialog {
  constructor(root) {
    this.root = root;
    this.onConfirm = null;
    root.querySelector('[data-action="no"]').addEventListener('click', () => this.close());
    root.querySelector('[data-action="yes"]').addEventListener('click', (e) => {
      if (e.detail === 0) return; // keyboard "click" (Enter/Space) doesn't count, only a real mouse click
      this.close();
      if (this.onConfirm) this.onConfirm();
    });
  }

  get isOpen() { return !this.root.hidden; }

  open(onConfirm) {
    this.onConfirm = onConfirm;
    this.root.hidden = false;
    document.body.classList.add('dialog-open');
    this.root.querySelector('[data-action="no"]').focus();
  }

  close() {
    this.root.hidden = true;
    document.body.classList.remove('dialog-open');
  }

  /** Keys while open: everything is swallowed, Esc/Enter/Space mean "no". */
  handleKey(event) {
    event.preventDefault();
    if (['Escape', 'Enter', ' '].includes(event.key)) this.close();
  }
}
