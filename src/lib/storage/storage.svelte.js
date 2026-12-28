// The one place the app reads and writes quizzes. Two ways to store them:
//   server – quizzes/ next to the app, run with server.py
//   folder – a folder the user picks in the browser (when the app is just a website)

import { parseQuiz, mediaFilesOf } from '../quiz/model.js';
import * as server from './server.js';
import * as folder from './folder.svelte.js';

export const storage = $state({
  // 'starting' | 'server' | 'folder'
  mode: 'starting',
  // only for 'folder': 'unsupported' | 'none' | 'needs-permission' | 'ready'
  folderStatus: 'none',
  folderName: ''
});

let rememberedHandle = null;

export async function initStorage() {
  if (await server.isAvailable()) {
    storage.mode = 'server';
    return;
  }

  storage.mode = 'folder';
  if (!folder.isSupported()) {
    storage.folderStatus = 'unsupported';
    return;
  }

  rememberedHandle = await folder.rememberedFolder();
  if (!rememberedHandle) {
    storage.folderStatus = 'none';
  } else if (await folder.hasPermission(rememberedHandle)) {
    folder.useFolder(rememberedHandle);
    markFolderReady();
  } else {
    storage.folderName = rememberedHandle.name;
    storage.folderStatus = 'needs-permission';
  }
}

export function isReady() {
  return storage.mode === 'server' || (storage.mode === 'folder' && storage.folderStatus === 'ready');
}

// Returns false when the user closes the picker without choosing.
export async function chooseFolder() {
  try {
    await folder.pickFolder();
  } catch (error) {
    if (error.name === 'AbortError') return false;
    throw error;
  }
  markFolderReady();
  return true;
}

export async function reopenRememberedFolder() {
  await folder.reopenFolder(rememberedHandle);
  markFolderReady();
}

function markFolderReady() {
  storage.folderName = folder.folderName();
  storage.folderStatus = 'ready';
}

function backend() {
  return storage.mode === 'server' ? server : folder;
}

// Where quizzes live, for messages like "Uloží se do quizzes/silvestr/".
export function locationLabel() {
  return storage.mode === 'server' ? 'quizzes' : storage.folderName;
}

export function listQuizFiles() {
  return backend().listFiles();
}

export async function loadQuizFile(fileName) {
  let text;
  try {
    text = await backend().readText(fileName);
  } catch (error) {
    return { fileName, data: null, quiz: null, errors: [error.message], warnings: [], problems: [], playable: false };
  }

  const result = { fileName, text, ...parseQuiz(text) };
  if (storage.mode === 'folder' && result.quiz) {
    await folder.prepareMedia(mediaFilesOf(result.quiz));
  }
  return result;
}

export async function loadAllQuizzes() {
  const files = await listQuizFiles();
  return Promise.all(files.map(loadQuizFile));
}

export function saveQuizFile(fileName, text, { isNew = false } = {}) {
  return backend().writeText(fileName, text, isNew);
}

// Returns the path to put into the quiz, e.g. "silvestr/pisen.mp3".
export function uploadMedia(quizFolder, file) {
  return backend().saveMedia(quizFolder, file);
}

export function mediaUrl(path) {
  if (!path) return '';
  if (/^(https?:|data:|blob:)/.test(path)) return path;
  return backend().mediaUrl(String(path));
}
