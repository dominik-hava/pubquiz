/*
 * Quiz file structure (see kviz-sablona.toml):
 *
 *   [quiz]                          title, subtitle, timer, handin_timer, rules, show_intro, show_rules
 *   [[round]]                       author, title
 *     [[round.topic]]               name, icon
 *       [[round.topic.question]]    type, text, answer, …
 *     [round.guess]                 text, answer, note, timer
 *
 * The raw data (as parsed from TOML) is what the builder edits. normalizeQuiz() turns it into
 * the model the slides use and collects problems; a quiz with errors can be previewed but not played.
 */
import { parse as parseToml } from 'smol-toml';
import { ICON_NAMES } from '../icons.js';

export const LETTERS = 'ABCDEFGH';

export const DEFAULT_RULES = [
  'Správná odpověď = 1 bod, špatná nic nebere. Půl bodu jen tam, kde to otázka uvádí.',
  'Tipovačka: bod pro nejbližší odhad, při shodě pro všechny nejbližší.',
  'Dvě odpovědi na jednu otázku = špatně.',
  'Arch odevzdáte po kole, pak už nejde měnit.',
  'U osob stačí příjmení, pokud otázka neříká jinak.',
  'Žádné telefony, hodinky ani taháky.'
];

export const QUESTION_TYPES = {
  open: { label: 'Otevřená otázka' },
  fill: {
    label: 'Doplňovačka',
    validate(question, problems) {
      if (!/_{3,}/.test(question.text)) problems.warn('v doplňovačce chybí mezera ___ (tři podtržítka).');
    }
  },
  choice: {
    label: 'Výběr z možností',
    hasNoAnswerText: true,
    validate(question, problems) {
      if (question.options.length < 2) problems.error('výběr potřebuje aspoň 2 možnosti.');
      if (question.options.length > LETTERS.length) problems.error(`výběr může mít nejvýš ${LETTERS.length} možností.`);
      if (question.options.some((option) => option.trim() === '')) problems.error('některá možnost je prázdná.');
      if (question.correct.length === 0) problems.error('není označená správná odpověď.');
      for (const letter of question.correct) {
        const index = LETTERS.indexOf(letter);
        if (index < 0 || index >= question.options.length) problems.error(`správná odpověď „${letter}“ není mezi možnostmi.`);
      }
    }
  },
  pairs: {
    label: 'Spojování dvojic',
    hasNoAnswerText: true,
    validate(question, problems) {
      if (question.left.length === 0 || question.left.length !== question.right.length) {
        problems.error('levý a pravý sloupec musí mít stejný počet položek.');
      }
      if (question.left.concat(question.right).some((item) => item.trim() === '')) problems.error('některá položka dvojic je prázdná.');
      if (question.pairs.length !== question.left.length) problems.error('u každé položky vlevo musí být vybraná dvojice.');
      for (const [number, letter] of question.pairs) {
        if (number < 1 || number > question.left.length || LETTERS.indexOf(letter) >= question.right.length) {
          problems.error(`dvojice „${number}${letter}“ neexistuje.`);
        }
      }
    }
  },
  image: { label: 'Obrázek', media: 'image' },
  video: { label: 'Video', media: 'video' },
  audio: { label: 'Zvuk', media: 'audio' }
};

function asList(value) {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

function readRules(value) {
  const rules = asList(value).map((rule) => String(rule).trim()).filter(Boolean);
  return rules.length > 0 ? rules : DEFAULT_RULES;
}

function asPositiveNumber(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : fallback;
}

export function parsePairs(text) {
  const matches = String(text || '').toUpperCase().match(/\d+\s*[A-H]/g) || [];
  return matches.map((pair) => [Number(pair.match(/\d+/)[0]), pair.slice(-1)]);
}

// Problems keep where they happened, so the builder can show them next to the right item.
function createProblems() {
  const list = [];
  const add = (level, location, label, message) => list.push({ level, location, text: `${label}: ${message}` });
  return {
    list,
    at(location, label) {
      return {
        error: (message) => add('error', location, label, message),
        warn: (message) => add('warning', location, label, message)
      };
    }
  };
}

export function parseQuiz(text) {
  let data;
  try {
    data = parseToml(text);
  } catch (error) {
    const where = error.line ? `Řádek ${error.line}` : 'Soubor';
    const detail = error.message.split('\n')[0].replace(/^Invalid TOML document:\s*/, '');
    const message = `${where}: chyba v zápisu (${detail}). Zkontroluj, že je text v "uvozovkách" a každý řádek má tvar klíč = hodnota.`;
    return { data: null, quiz: null, errors: [message], warnings: [], problems: [] };
  }
  return { data, ...normalizeQuiz(data) };
}

export function normalizeQuiz(data) {
  const problems = createProblems();
  const meta = data.quiz || {};
  const quiz = {
    title: meta.title || 'Kvízový večer',
    subtitle: meta.subtitle || '',
    timer: asPositiveNumber(meta.timer, 60),
    handinTimer: asPositiveNumber(meta.handin_timer, 60),
    rules: readRules(meta.rules),
    showIntro: meta.show_intro !== false,
    showRules: meta.show_rules !== false,
    rounds: []
  };

  if (!meta.title) problems.at({}, 'Kvíz').warn('nemá název – použije se „Kvízový večer“.');
  const rounds = asList(data.round);
  if (rounds.length === 0) problems.at({}, 'Kvíz').error('nemá žádné kolo.');

  rounds.forEach((rawRound, roundIndex) => {
    quiz.rounds.push(readRound(rawRound, roundIndex, quiz, problems));
  });

  const errors = problems.list.filter((problem) => problem.level === 'error').map((problem) => problem.text);
  const warnings = problems.list.filter((problem) => problem.level === 'warning').map((problem) => problem.text);
  return { quiz, errors, warnings, problems: problems.list, playable: errors.length === 0 };
}

function readRound(raw, roundIndex, quiz, problems) {
  const number = roundIndex + 1;
  const label = `Kolo ${number}`;
  const round = { number, title: raw.title || '', author: raw.author || '', topics: [], questions: [], guess: null };

  const rawTopics = asList(raw.topic);
  if (rawTopics.length === 0) problems.at({ round: roundIndex }, label).error('nemá žádné téma.');
  if (raw.question) problems.at({ round: roundIndex }, label).error('otázky patří pod téma: [[round.topic.question]], ne [[round.question]].');

  rawTopics.forEach((rawTopic, topicIndex) => {
    const topic = { name: rawTopic.name || '', icon: rawTopic.icon || 'mug', questions: [] };
    const topicLocation = { round: roundIndex, topic: topicIndex };
    const topicLabel = `${label} · ${topic.name || 'téma ' + (topicIndex + 1)}`;
    if (!rawTopic.name) problems.at(topicLocation, topicLabel).error('téma nemá název.');
    if (rawTopic.icon && !ICON_NAMES.includes(rawTopic.icon)) {
      problems.at(topicLocation, topicLabel).warn(`neznámá ikona „${rawTopic.icon}“. Možnosti: ${ICON_NAMES.join(', ')}.`);
    }

    const rawQuestions = asList(rawTopic.question);
    if (rawQuestions.length === 0) problems.at(topicLocation, topicLabel).error('téma nemá žádnou otázku.');

    rawQuestions.forEach((rawQuestion, questionIndex) => {
      const questionNumber = round.questions.length + 1;
      const location = { round: roundIndex, topic: topicIndex, question: questionIndex };
      const question = readQuestion(rawQuestion, questionNumber, topic, quiz, problems.at(location, `${label} · otázka ${questionNumber}`));
      topic.questions.push(question);
      round.questions.push(question);
    });
    round.topics.push(topic);
  });

  const guessLocation = { round: roundIndex, guess: true };
  if (raw.guess && raw.guess.text) {
    round.guess = {
      text: String(raw.guess.text),
      answer: raw.guess.answer ?? '',
      note: raw.guess.note || '',
      timer: asPositiveNumber(raw.guess.timer, quiz.timer),
      topic: round.topics[round.topics.length - 1]
    };
    if (round.guess.answer === '') problems.at(guessLocation, `${label} · tipovačka`).error('chybí odpověď.');
  } else if (raw.guess) {
    problems.at(guessLocation, `${label} · tipovačka`).error('chybí text tipovačky.');
  } else {
    problems.at({ round: roundIndex }, label).warn('nemá tipovačku.');
  }
  return round;
}

function readQuestion(raw, number, topic, quiz, problems) {
  const type = String(raw.type || 'open').toLowerCase();
  const definition = QUESTION_TYPES[type];
  const question = {
    number,
    type,
    topic,
    text: String(raw.text || ''),
    answer: raw.answer ?? '',
    accept: raw.accept || '',
    note: raw.note || '',
    prompt: raw.prompt || '',
    timer: asPositiveNumber(raw.timer, quiz.timer),
    options: asList(raw.options).map(String),
    correct: asList(raw.correct).map((letter) => String(letter).trim().toUpperCase()),
    left: asList(raw.left).map(String),
    right: asList(raw.right).map(String),
    pairs: type === 'pairs' ? parsePairs(raw.correct) : [],
    file: raw.file || '',
    answerFile: raw.answer_file || '',
    start: asPositiveNumber(raw.start, 0),
    end: asPositiveNumber(raw.end, 0)
  };

  if (!definition) {
    problems.error(`neznámý typ „${raw.type}“. Povolené: ${Object.keys(QUESTION_TYPES).join(', ')}.`);
    return question;
  }
  if (!question.text) problems.error('chybí text otázky.');
  if (!definition.hasNoAnswerText && question.answer === '') problems.error('chybí odpověď.');
  if (definition.media && !question.file) problems.error('chybí soubor.');
  if (question.end && question.end <= question.start) problems.error('konec ukázky musí být za začátkem.');
  if (definition.validate) definition.validate(question, problems);
  return question;
}

// Every picture, sound and video the quiz uses, as written in the file ("silvestr/pisen.mp3").
export function mediaFilesOf(quiz) {
  const files = new Set();
  for (const round of quiz.rounds) {
    for (const question of round.questions) {
      if (!QUESTION_TYPES[question.type]?.media) continue;
      if (question.file) files.add(question.file);
      if (question.answerFile) files.add(question.answerFile);
    }
  }
  return [...files];
}
