import { parseQuiz } from './model.js';

const WRITE_HEADERS = { 'X-Pubquiz': '1' };

async function errorFrom(response) {
  try {
    const data = await response.json();
    return new Error(data.error || `Chyba serveru (${response.status}).`);
  } catch {
    return new Error(`Chyba serveru (${response.status}).`);
  }
}

export async function listQuizFiles() {
  const response = await fetch('/api/quizzes', { cache: 'no-store' });
  if (!response.ok) throw await errorFrom(response);
  const data = await response.json();
  return data.files;
}

export async function loadQuizFile(fileName) {
  const response = await fetch('/quizzes/' + encodeURIComponent(fileName), { cache: 'no-store' });
  if (!response.ok) {
    return { fileName, data: null, quiz: null, errors: [`Soubor nejde načíst (${response.status}).`], warnings: [], problems: [] };
  }
  const text = await response.text();
  return { fileName, text, ...parseQuiz(text) };
}

export async function loadAllQuizzes() {
  const files = await listQuizFiles();
  return Promise.all(files.map(loadQuizFile));
}

export async function saveQuizFile(fileName, text, { isNew = false } = {}) {
  const url = '/api/quizzes/' + encodeURIComponent(fileName) + (isNew ? '?new=1' : '');
  const response = await fetch(url, {
    method: 'PUT',
    headers: { ...WRITE_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' },
    body: text
  });
  if (!response.ok) throw await errorFrom(response);
}

// Returns the path to put into the quiz, e.g. "silvestr/pisen.mp3".
export async function uploadMedia(quizFolder, file) {
  const url = `/api/media/${encodeURIComponent(quizFolder)}/${encodeURIComponent(file.name)}`;
  const response = await fetch(url, { method: 'POST', headers: WRITE_HEADERS, body: file });
  if (!response.ok) throw await errorFrom(response);
  const data = await response.json();
  return data.file;
}
