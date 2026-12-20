/**
 * Shared helpers. Every other script adds itself to the `PubQuiz` namespace,
 * so the app works when index.html is opened straight from disk (file://),
 * where browsers refuse ES modules. Load order is set in index.html.
 */
window.PubQuiz = {};

(function (PQ) {
  'use strict';

  const LETTERS = 'ABCDEFGH';

  /** Escape any user text before it goes into HTML. */
  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  /** 75 → "1:15" */
  function formatTime(seconds) {
    const s = Math.max(0, Math.floor(seconds || 0));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  /** Inline stroke icons (24×24 viewBox). Add new ones here; topics can pick them with `icon = "…"`. */
  const ICONS = {
    mug: '<path d="M5 8h10v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/><path d="M15 11h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2"/><path d="M5 8a3 3 0 0 1 3-4 3 3 0 0 1 5 0 3 3 0 0 1 2 4"/>',
    music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>',
    flask: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/><path d="M7 15h10"/>',
    ball: '<circle cx="12" cy="12" r="10"/><path d="M12 7l4 3-1.5 4.5h-5L8 10z"/><path d="M12 2v5M16 10l5-2M14.5 14.5l3 5M9.5 14.5l-3 5M8 10L3 8"/>',
    film: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M7 4v16M17 4v16M2 9h5M2 15h5M17 9h5M17 15h5"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    swap: '<path d="M4 7h13l-3-3M20 17H7l3 3"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'
  };

  function icon(name, size, color, strokeWidth = 1.6, extra = '') {
    const body = ICONS[name] || ICONS.mug;
    return `<svg aria-hidden="true" ${extra} width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  }

  /** Media paths in the quiz file are relative to the media/ folder next to index.html. */
  function mediaUrl(file) {
    if (!file) return null;
    if (/^(https?:|data:|blob:)/.test(file)) return file;
    return 'media/' + String(file).split('/').map(encodeURIComponent).join('/');
  }

  /** Czech plural: 1 kolo, 2 kola, 5 kol */
  function roundsWord(n) {
    return n === 1 ? 'kolo' : n >= 2 && n <= 4 ? 'kola' : 'kol';
  }

  PQ.util = { LETTERS, ICON_NAMES: Object.keys(ICONS), escapeHtml, formatTime, icon, mediaUrl, roundsWord };
})(window.PubQuiz);
