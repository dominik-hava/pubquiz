// Quizzes stored next to the app and served by server.py.

const WRITE_HEADERS = { 'X-Pubquiz': '1' };

async function errorFrom(response) {
  try {
    const data = await response.json();
    return new Error(data.error || `Chyba serveru (${response.status}).`);
  } catch {
    return new Error(`Chyba serveru (${response.status}).`);
  }
}

// server.py only listens on this computer, so there is nothing to ask anywhere else.
export async function isAvailable() {
  if (!['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)) return false;
  try {
    const response = await fetch('/api/quizzes', { cache: 'no-store' });
    const type = response.headers.get('Content-Type') || '';
    return response.ok && type.includes('application/json');
  } catch {
    return false;
  }
}

export async function listFiles() {
  const response = await fetch('/api/quizzes', { cache: 'no-store' });
  if (!response.ok) throw await errorFrom(response);
  const data = await response.json();
  return data.files;
}

export async function readText(fileName) {
  const response = await fetch('/quizzes/' + encodeURIComponent(fileName), { cache: 'no-store' });
  if (!response.ok) throw new Error(`Soubor nejde načíst (${response.status}).`);
  return response.text();
}

export async function writeText(fileName, text, isNew) {
  const url = '/api/quizzes/' + encodeURIComponent(fileName) + (isNew ? '?new=1' : '');
  const response = await fetch(url, {
    method: 'PUT',
    headers: { ...WRITE_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' },
    body: text
  });
  if (!response.ok) throw await errorFrom(response);
}

export async function saveMedia(quizFolder, file) {
  const url = `/api/media/${encodeURIComponent(quizFolder)}/${encodeURIComponent(file.name)}`;
  const response = await fetch(url, { method: 'POST', headers: WRITE_HEADERS, body: file });
  if (!response.ok) throw await errorFrom(response);
  const data = await response.json();
  return data.file;
}

export function mediaUrl(path) {
  return '/quizzes/' + path.split('/').map(encodeURIComponent).join('/');
}
