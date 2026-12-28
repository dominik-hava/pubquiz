// Same rules as server.py, so both ways of saving produce the same file names.

export const QUIZ_FILE_NAME = /^[A-Za-z0-9][A-Za-z0-9_-]{0,80}\.toml$/;
export const QUIZ_FOLDER_NAME = /^[A-Za-z0-9][A-Za-z0-9_-]{0,80}$/;
export const MEDIA_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.mp3', '.m4a', '.wav', '.ogg', '.mp4', '.webm', '.mov'];

export function checkQuizFileName(fileName) {
  if (!QUIZ_FILE_NAME.test(fileName)) {
    throw new Error('Název souboru smí obsahovat jen písmena bez diakritiky, číslice, - a _ a musí končit .toml.');
  }
}

export function checkQuizFolderName(folder) {
  if (!QUIZ_FOLDER_NAME.test(folder)) throw new Error('Neplatný název složky kvízu.');
}

// "Píseň č. 1.MP3" -> { base: "pise-c-1", extension: ".mp3" }
export function safeMediaName(name) {
  const dot = name.lastIndexOf('.');
  const extension = dot > 0 ? name.slice(dot).toLowerCase() : '';
  const rawBase = dot > 0 ? name.slice(0, dot) : name;
  const base = rawBase
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
    .slice(0, 60);

  if (!MEDIA_EXTENSIONS.includes(extension)) {
    throw new Error(`Tenhle typ souboru nejde nahrát (${extension || 'bez přípony'}).`);
  }
  return { base: base || 'soubor', extension };
}
