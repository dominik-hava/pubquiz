// Quizzes in a folder the user picks on their own computer (File System Access API,
// Chrome and Edge). Used when the app runs as a plain website, e.g. on GitHub Pages.

import { SvelteMap } from 'svelte/reactivity';
import { checkQuizFileName, checkQuizFolderName, safeMediaName } from './names.js';

// A URL that fails to load, so a missing file shows up as missing.
const MISSING = 'data:,';

let root = null;
const mediaUrls = new SvelteMap();

export function isSupported() {
  return typeof window.showDirectoryPicker === 'function';
}

export function folderName() {
  return root ? root.name : '';
}

export async function pickFolder() {
  const handle = await window.showDirectoryPicker({ id: 'pubkviz', mode: 'readwrite' });
  await saveRememberedFolder(handle);
  useFolder(handle);
}

// The folder picked last time, if the browser still has it.
export async function rememberedFolder() {
  try {
    return await readRememberedFolder();
  } catch {
    return null;
  }
}

export async function hasPermission(handle) {
  return (await handle.queryPermission({ mode: 'readwrite' })) === 'granted';
}

// Must be called from a click, the browser asks the user.
export async function reopenFolder(handle) {
  const answer = await handle.requestPermission({ mode: 'readwrite' });
  if (answer !== 'granted') throw new Error('Bez přístupu ke složce nejde kvízy načíst ani uložit.');
  useFolder(handle);
}

export function useFolder(handle) {
  root = handle;
  for (const url of mediaUrls.values()) {
    if (url !== MISSING) URL.revokeObjectURL(url);
  }
  mediaUrls.clear();
}

export async function listFiles() {
  const names = [];
  for await (const [name, entry] of root.entries()) {
    if (entry.kind === 'file' && name.toLowerCase().endsWith('.toml') && !name.startsWith('.')) {
      names.push(name);
    }
  }
  return names.sort((a, b) => a.localeCompare(b, 'cs'));
}

export async function readText(fileName) {
  const handle = await root.getFileHandle(fileName);
  const file = await handle.getFile();
  return file.text();
}

export async function writeText(fileName, text, isNew) {
  checkQuizFileName(fileName);
  if (isNew && (await exists(root, fileName))) {
    throw new Error(`Soubor ${fileName} už ve složce je. Zvol jiný název.`);
  }
  const handle = await root.getFileHandle(fileName, { create: true });
  await writeFile(handle, text);
}

export async function saveMedia(quizFolder, file) {
  checkQuizFolderName(quizFolder);
  const { base, extension } = safeMediaName(file.name);
  const folder = await root.getDirectoryHandle(quizFolder, { create: true });

  let name = base + extension;
  let counter = 2;
  while (await exists(folder, name)) {
    name = `${base}-${counter}${extension}`;
    counter += 1;
  }

  const handle = await folder.getFileHandle(name, { create: true });
  await writeFile(handle, file);

  const path = `${quizFolder}/${name}`;
  mediaUrls.set(path, URL.createObjectURL(file));
  return path;
}

// Media files are opened once, before the quiz is shown, because the slides need plain URLs.
export async function prepareMedia(paths) {
  const waiting = paths
    .filter((path) => !mediaUrls.has(path))
    .map(async (path) => {
      try {
        const file = await openFile(path);
        mediaUrls.set(path, URL.createObjectURL(file));
      } catch {
        mediaUrls.set(path, MISSING);
      }
    });
  await Promise.all(waiting);
}

export function mediaUrl(path) {
  return mediaUrls.get(path) ?? MISSING;
}

async function openFile(path) {
  const parts = path.split('/');
  const fileName = parts.pop();
  let folder = root;
  for (const part of parts) {
    if (part === '..' || part === '.' || part === '') throw new Error('Neplatná cesta.');
    folder = await folder.getDirectoryHandle(part);
  }
  const handle = await folder.getFileHandle(fileName);
  return handle.getFile();
}

async function exists(folder, name) {
  try {
    await folder.getFileHandle(name);
    return true;
  } catch {
    return false;
  }
}

async function writeFile(handle, content) {
  const writable = await handle.createWritable();
  await writable.write(content);
  await writable.close();
}

// The picked folder is kept in IndexedDB, so the user doesn't have to pick it again next time.

const DATABASE = 'pubkviz';
const STORE = 'folders';
const KEY = 'quizzes';

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function saveRememberedFolder(handle) {
  const database = await openDatabase();
  await new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE, 'readwrite');
    transaction.objectStore(STORE).put(handle, KEY);
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
  });
  database.close();
}

async function readRememberedFolder() {
  const database = await openDatabase();
  const handle = await new Promise((resolve, reject) => {
    const request = database.transaction(STORE).objectStore(STORE).get(KEY);
    request.onsuccess = () => resolve(request.result ?? null);
    request.onerror = () => reject(request.error);
  });
  database.close();
  return handle;
}
