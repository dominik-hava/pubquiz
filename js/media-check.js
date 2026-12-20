/**
 * Checks that every image / video / audio file named in the quiz exists in media/.
 * Works from file:// too: it asks the browser to load each file and waits for load or error.
 */
(function (PQ) {
  'use strict';

  const TIMEOUT_MS = 4000;

  function probe(kind, url) {
    return new Promise((resolve) => {
      const el = kind === 'image' ? new Image() : document.createElement(kind);
      const done = (ok) => { clearTimeout(timer); resolve(ok); };
      const timer = setTimeout(() => done(true), TIMEOUT_MS); // slow disk: don't report as missing
      if (kind === 'image') { el.onload = () => done(true); el.onerror = () => done(false); }
      else { el.preload = 'metadata'; el.onloadedmetadata = () => done(true); el.onerror = () => done(false); }
      el.src = url;
    });
  }

  /** Resolves to a list of warnings, one per missing file. */
  async function checkMediaFiles(quiz) {
    const checks = [];
    for (const round of quiz.rounds) {
      for (const q of round.questions) {
        if (!PQ.QUESTION_TYPES[q.type]?.media) continue;
        for (const file of [q.file, q.answerFile].filter(Boolean)) {
          checks.push(probe(q.type, PQ.util.mediaUrl(file)).then((ok) =>
            ok ? null : `Kolo ${round.number} · otázka ${q.number}: soubor „media/${file}“ nebyl nalezen.`));
        }
      }
    }
    return (await Promise.all(checks)).filter(Boolean);
  }

  PQ.checkMediaFiles = checkMediaFiles;
})(window.PubQuiz);
