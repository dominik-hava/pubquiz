import { QUESTION_TYPES } from './model.js';
import { mediaUrl, locationLabel } from '../storage/storage.svelte.js';

// Resolves to one message per media file the browser can't load.
export async function findMissingMedia(quiz) {
  const checks = [];
  for (const round of quiz.rounds) {
    for (const question of round.questions) {
      const mediaKind = QUESTION_TYPES[question.type]?.media;
      if (!mediaKind) continue;
      for (const file of [question.file, question.answerFile]) {
        if (!file) continue;
        const check = canLoad(mediaKind, mediaUrl(file)).then((ok) => {
          if (ok) return null;
          return `Kolo ${round.number} · otázka ${question.number}: soubor „${file}“ nebyl nalezen ve složce ${locationLabel()}/.`;
        });
        checks.push(check);
      }
    }
  }
  const results = await Promise.all(checks);
  return results.filter(Boolean);
}

function canLoad(kind, url) {
  return new Promise((resolve) => {
    const element = kind === 'image' ? new Image() : document.createElement(kind);
    const timeout = setTimeout(() => resolve(true), 4000);
    const finish = (ok) => {
      clearTimeout(timeout);
      resolve(ok);
    };

    if (kind === 'image') {
      element.onload = () => finish(true);
    } else {
      element.preload = 'metadata';
      element.onloadedmetadata = () => finish(true);
    }
    element.onerror = () => finish(false);
    element.src = url;
  });
}
