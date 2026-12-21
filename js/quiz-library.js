import { parseQuiz, QUESTION_TYPES } from './quiz-model.js';
import { mediaUrl } from './util.js';

export const QUIZ_FOLDER = 'quizzes/';

// Reads the folder listing the web server returns for quizzes/ and keeps the .toml links.
// Works with server.js as well as `python3 -m http.server` or any server that lists folders.
export async function listQuizFiles() {
  const response = await fetch(QUIZ_FOLDER, { cache: 'no-store' });
  if (!response.ok) throw new Error(`Složka ${QUIZ_FOLDER} nejde načíst (${response.status}).`);

  const listing = new DOMParser().parseFromString(await response.text(), 'text/html');
  const names = [...listing.querySelectorAll('a[href]')]
    .map((link) => decodeURIComponent(link.getAttribute('href').split('/').pop()))
    .filter((name) => name.toLowerCase().endsWith('.toml'));

  return [...new Set(names)].sort((a, b) => a.localeCompare(b, 'cs'));
}

export async function loadQuiz(fileName) {
  const response = await fetch(QUIZ_FOLDER + encodeURIComponent(fileName), { cache: 'no-store' });
  if (!response.ok) {
    return { fileName, quiz: null, errors: [`Soubor nejde načíst (${response.status}).`], warnings: [] };
  }
  const result = parseQuiz(await response.text());
  if (result.quiz) result.quiz.baseUrl = QUIZ_FOLDER;
  return { fileName, ...result };
}

export async function loadAllQuizzes() {
  const names = await listQuizFiles();
  return Promise.all(names.map(loadQuiz));
}

// Resolves to one warning per media file that the browser can't load.
export async function findMissingMedia(quiz) {
  const checks = [];
  for (const round of quiz.rounds) {
    for (const question of round.questions) {
      if (!QUESTION_TYPES[question.type]?.media) continue;
      for (const file of [question.file, question.answerFile]) {
        if (!file) continue;
        const check = canLoad(question.type, mediaUrl(file, quiz.baseUrl)).then((ok) => {
          if (ok) return null;
          return `Kolo ${round.number} · otázka ${question.number}: soubor „${file}“ nebyl nalezen (hledám ho v ${quiz.baseUrl}).`;
        });
        checks.push(check);
      }
    }
  }
  const results = await Promise.all(checks);
  return results.filter(Boolean);
}

function canLoad(type, url) {
  return new Promise((resolve) => {
    const element = type === 'image' ? new Image() : document.createElement(type);
    const timeout = setTimeout(() => resolve(true), 4000);
    const finish = (ok) => {
      clearTimeout(timeout);
      resolve(ok);
    };

    if (type === 'image') {
      element.onload = () => finish(true);
    } else {
      element.preload = 'metadata';
      element.onloadedmetadata = () => finish(true);
    }
    element.onerror = () => finish(false);
    element.src = url;
  });
}
