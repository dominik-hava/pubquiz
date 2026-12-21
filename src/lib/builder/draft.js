/*
 * The builder edits a "draft": the same shape as the TOML file (quiz, round[], round.topic[],
 * topic.question[], round.guess), plus an `_id` on list items so Svelte can track them.
 * toToml() writes it back in a fixed key order and skips empty fields.
 */
import { stringify } from 'smol-toml';
import { LETTERS, parsePairs } from '../quiz/model.js';

let nextId = 1;
const newId = () => nextId++;

function asList(value) {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

export function createQuestion(type = 'open') {
  const question = { _id: newId(), type, text: '', answer: '', accept: '', note: '', timer: null };
  if (type === 'fill') {
    question.prompt = '';
    question.text = '___';
  }
  if (type === 'choice') {
    question.options = ['', '', '', ''];
    question.correct = [];
  }
  if (type === 'pairs') {
    question.left = ['', '', ''];
    question.right = ['', '', ''];
    question.correct = '';
  }
  if (type === 'image' || type === 'video' || type === 'audio') {
    question.file = '';
    question.answer_file = '';
    question.start = 0;
    question.end = 0;
  }
  return question;
}

// Switching type keeps what both types share (text, note, timer, answer when it makes sense).
export function changeQuestionType(question, type) {
  const fresh = createQuestion(type);
  fresh._id = question._id;
  for (const key of ['text', 'note', 'timer', 'accept']) {
    if (question[key]) fresh[key] = question[key];
  }
  if (question.answer && type !== 'choice' && type !== 'pairs') fresh.answer = question.answer;
  for (const key of ['file', 'answer_file', 'start', 'end']) {
    if (key in fresh && question[key]) fresh[key] = question[key];
  }
  return fresh;
}

export function createTopic(name = '') {
  return { _id: newId(), name, icon: 'mug', question: [createQuestion('open')] };
}

export function createRound() {
  return { _id: newId(), author: '', title: '', topic: [createTopic()], guess: createGuess() };
}

export function createGuess() {
  return { text: '', answer: '', note: '' };
}

export function createDraft(title) {
  return {
    quiz: { title, subtitle: '', timer: 60, handin_timer: 60, show_intro: true, show_rules: true, rules: [] },
    round: [createRound()]
  };
}

// Raw TOML data → draft. Unknown keys are kept so nothing written by hand gets lost.
export function draftFromData(data) {
  const meta = data.quiz || {};
  return {
    quiz: {
      ...meta,
      title: meta.title || '',
      subtitle: meta.subtitle || '',
      timer: meta.timer || 60,
      handin_timer: meta.handin_timer || 60,
      show_intro: meta.show_intro !== false,
      show_rules: meta.show_rules !== false,
      rules: asList(meta.rules).map(String)
    },
    round: asList(data.round).map((round) => ({
      ...round,
      _id: newId(),
      author: round.author || '',
      title: round.title || '',
      topic: asList(round.topic).map((topic) => ({
        ...topic,
        _id: newId(),
        name: topic.name || '',
        icon: topic.icon || 'mug',
        question: asList(topic.question).map(questionFromData)
      })),
      guess: round.guess ? { text: '', answer: '', note: '', ...round.guess, answer: String(round.guess.answer ?? '') } : null
    }))
  };
}

function questionFromData(raw) {
  const type = String(raw.type || 'open').toLowerCase();
  const question = { ...createQuestion(type), ...raw, type, _id: newId() };
  question.answer = String(raw.answer ?? '');
  question.timer = raw.timer || null;
  if (type === 'choice') {
    question.options = asList(raw.options).map(String);
    question.correct = asList(raw.correct).map((letter) => String(letter).toUpperCase());
  }
  if (type === 'pairs') {
    question.left = asList(raw.left).map(String);
    question.right = asList(raw.right).map(String);
    question.correct = String(raw.correct || '');
  }
  return question;
}

/* ── Pairs: the builder shows one select per left item ── */

export function pairLetterFor(question, leftIndex) {
  const pair = parsePairs(question.correct).find(([number]) => number === leftIndex + 1);
  return pair ? pair[1] : '';
}

export function setPairLetter(question, leftIndex, letter) {
  const letters = question.left.map((_, index) => (index === leftIndex ? letter : pairLetterFor(question, index)));
  question.correct = letters
    .map((value, index) => (value ? `${index + 1}${value}` : ''))
    .filter(Boolean)
    .join(' ');
}

export { LETTERS };

/* ── Saving ── */

const QUIZ_KEYS = ['title', 'subtitle', 'timer', 'handin_timer', 'show_intro', 'show_rules', 'rules'];
const ROUND_KEYS = ['title', 'author'];
const TOPIC_KEYS = ['name', 'icon'];
const QUESTION_KEYS = ['type', 'prompt', 'text', 'options', 'left', 'right', 'correct', 'file', 'start', 'end', 'answer', 'answer_file', 'accept', 'note', 'timer'];
const GUESS_KEYS = ['text', 'answer', 'note', 'timer'];

function isEmpty(value) {
  if (value === undefined || value === null || value === '') return true;
  if (Array.isArray(value)) return value.every((item) => isEmpty(item));
  return false;
}

// Copies the known keys in a fixed order, then any extra keys from the file, skipping empty values.
function clean(source, orderedKeys, skip = []) {
  const result = {};
  const keys = orderedKeys.concat(Object.keys(source).filter((key) => !orderedKeys.includes(key)));
  for (const key of keys) {
    if (key.startsWith('_') || skip.includes(key)) continue;
    const value = source[key];
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) continue;
    if (isEmpty(value)) continue;
    result[key] = value;
  }
  return result;
}

function cleanQuiz(quiz) {
  const rules = quiz.rules.map((rule) => rule.trim()).filter(Boolean);
  const result = clean({ ...quiz, rules }, QUIZ_KEYS, ['show_intro', 'show_rules']);
  if (quiz.timer === 60) delete result.timer;
  if (quiz.handin_timer === 60) delete result.handin_timer;
  if (quiz.show_intro === false) result.show_intro = false;
  if (quiz.show_rules === false) result.show_rules = false;
  return result;
}

function cleanQuestion(question) {
  const result = clean(question, QUESTION_KEYS);
  result.type = question.type;
  if (question.type === 'choice') {
    const correct = question.correct.filter((letter) => LETTERS.indexOf(letter) < question.options.length);
    if (correct.length === 1) result.correct = correct[0];
    else if (correct.length > 1) result.correct = correct;
    else delete result.correct;
  }
  if (question.type === 'choice' || question.type === 'pairs') delete result.answer;
  for (const key of ['start', 'end', 'timer']) {
    if (!result[key]) delete result[key];
  }
  return clean(result, QUESTION_KEYS);
}

export function toToml(draft) {
  const data = { quiz: cleanQuiz(draft.quiz), round: [] };
  for (const round of draft.round) {
    const cleanRound = clean(round, ROUND_KEYS, ['topic', 'guess']);
    cleanRound.topic = round.topic.map((topic) => ({
      ...clean(topic, TOPIC_KEYS, ['question']),
      question: topic.question.map(cleanQuestion)
    }));
    if (round.guess && (round.guess.text || round.guess.answer)) cleanRound.guess = clean(round.guess, GUESS_KEYS);
    data.round.push(cleanRound);
  }
  return indent(stringify(data)) + '\n';
}

// Indents topics and questions like the template, so a hand-edit stays easy to follow.
function indent(toml) {
  const depthOf = { '[[round]]': 0, '[[round.topic]]': 1, '[round.guess]': 1, '[[round.topic.question]]': 2 };
  let depth = 0;
  return toml
    .split('\n')
    .map((line) => {
      const header = line.trim();
      if (header in depthOf) depth = depthOf[header];
      else if (header.startsWith('[')) depth = 0;
      if (line === '') return line;
      return '  '.repeat(depth) + line;
    })
    .join('\n')
    .replace(/\n+(\[\[round\]\])/g, '\n\n$1');
}

/* ── File names ── */

export function fileNameFromTitle(title) {
  const base = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return (base || 'kviz') + '.toml';
}

export function mediaFolderFor(fileName) {
  return fileName.replace(/\.toml$/i, '');
}
