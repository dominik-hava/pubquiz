import { getContext, setContext } from 'svelte';
import { normalizeQuiz } from '../quiz/model.js';
import {
  createDraft, createRound, createTopic, createQuestion, createGuess,
  changeQuestionType, toToml, fileNameFromTitle, mediaFolderFor
} from './draft.js';

const KEY = Symbol('builder');

/*
 * Everything the builder edits lives here: the draft, which item is selected, the file name.
 * Components get it with useBuilder() and change the draft through these methods.
 */
export class BuilderStore {
  draft = $state(null);
  selection = $state({ kind: 'quiz' });
  fileName = $state('');
  isNew = $state(true);
  savedToml = $state('');
  previewAnswer = $state(false);

  toml = $derived(this.draft ? toToml($state.snapshot(this.draft)) : '');
  model = $derived(this.draft ? normalizeQuiz($state.snapshot(this.draft)) : null);
  dirty = $derived(this.toml !== this.savedToml);
  mediaFolder = $derived(mediaFolderFor(this.fileName));

  startNew() {
    this.draft = createDraft('Nový kvíz');
    this.fileName = fileNameFromTitle('Nový kvíz');
    this.isNew = true;
    this.savedToml = '';
    this.selection = { kind: 'quiz' };
  }

  open(fileName, draft) {
    this.draft = draft;
    this.fileName = fileName;
    this.isNew = false;
    this.savedToml = this.toml;
    this.selection = { kind: 'quiz' };
  }

  markSaved() {
    this.isNew = false;
    this.savedToml = this.toml;
  }

  // While a new quiz isn't saved yet, its file name follows the title.
  updateTitle(title) {
    this.draft.quiz.title = title;
    if (this.isNew) this.fileName = fileNameFromTitle(title);
  }

  select(selection) {
    this.selection = selection;
    this.previewAnswer = false;
  }

  get selectedRound() {
    return this.draft.round[this.selection.round];
  }

  get selectedTopic() {
    return this.selectedRound?.topic[this.selection.topic];
  }

  get selectedQuestion() {
    return this.selectedTopic?.question[this.selection.question];
  }

  /* ── Adding ── */

  addRound() {
    this.draft.round.push(createRound());
    const round = this.draft.round.length - 1;
    this.select({ kind: 'round', round });
  }

  addTopic(round) {
    this.draft.round[round].topic.push(createTopic());
    const topic = this.draft.round[round].topic.length - 1;
    this.select({ kind: 'topic', round, topic });
  }

  addQuestion(round, topic, type = 'open') {
    const questions = this.draft.round[round].topic[topic].question;
    questions.push(createQuestion(type));
    this.select({ kind: 'question', round, topic, question: questions.length - 1 });
  }

  addGuess(round) {
    this.draft.round[round].guess = createGuess();
    this.select({ kind: 'guess', round });
  }

  setQuestionType(type) {
    const topic = this.selectedTopic;
    const index = this.selection.question;
    topic.question[index] = changeQuestionType(topic.question[index], type);
  }

  /* ── Moving and removing ── */

  listFor(selection) {
    if (selection.kind === 'round') return this.draft.round;
    if (selection.kind === 'topic') return this.draft.round[selection.round].topic;
    if (selection.kind === 'question') return this.draft.round[selection.round].topic[selection.topic].question;
    return null;
  }

  indexOf(selection) {
    return selection[selection.kind];
  }

  canMove(selection, direction) {
    const list = this.listFor(selection);
    if (!list) return false;
    const target = this.indexOf(selection) + direction;
    return target >= 0 && target < list.length;
  }

  move(selection, direction) {
    if (!this.canMove(selection, direction)) return;
    const list = this.listFor(selection);
    const from = this.indexOf(selection);
    const to = from + direction;
    const [item] = list.splice(from, 1);
    list.splice(to, 0, item);
    this.select({ ...selection, [selection.kind]: to });
  }

  remove(selection) {
    if (selection.kind === 'guess') {
      this.draft.round[selection.round].guess = null;
      this.select({ kind: 'round', round: selection.round });
      return;
    }
    const list = this.listFor(selection);
    list.splice(this.indexOf(selection), 1);
    if (selection.kind === 'round') this.select({ kind: 'quiz' });
    if (selection.kind === 'topic') this.select({ kind: 'round', round: selection.round });
    if (selection.kind === 'question') this.select({ kind: 'topic', round: selection.round, topic: selection.topic });
  }

  /* ── Problems for the outline and the inspector ── */

  problemsAt(selection) {
    if (!this.model) return [];
    return this.model.problems.filter((problem) => {
      const location = problem.location;
      if (selection.kind === 'quiz') return location.round === undefined;
      if (location.round !== selection.round) return false;
      if (selection.kind === 'round') return location.topic === undefined && !location.guess;
      if (selection.kind === 'guess') return location.guess === true;
      if (location.topic !== selection.topic) return false;
      if (selection.kind === 'topic') return location.question === undefined;
      return location.question === selection.question;
    });
  }

  hasErrorAt(selection) {
    return this.problemsAt(selection).some((problem) => problem.level === 'error');
  }
}

export function provideBuilder() {
  const store = new BuilderStore();
  setContext(KEY, store);
  return store;
}

export function useBuilder() {
  return getContext(KEY);
}
