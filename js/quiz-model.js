/**
 * Reads a quiz file (TOML) and turns it into the model the app uses.
 *
 * File structure (see kviz-sablona.toml for a full example):
 *
 *   [quiz]                     title, subtitle, timer, handin_timer, rules, show_intro, show_rules
 *   [[round]]                  author, title (optional)
 *     [[round.topic]]          name, icon (optional)
 *       [[round.topic.question]]  type, text, answer, …
 *     [round.guess]            text, answer
 *
 * parseQuiz(text) → { quiz, errors, warnings }. `quiz` is null when there are errors.
 */
(function (PQ) {
  'use strict';

  const { LETTERS, ICON_NAMES } = PQ.util;

  const DEFAULT_RULES = [
    'Správná odpověď = 1 bod, špatná nic nebere. Půl bodu jen tam, kde to otázka uvádí.',
    'Tipovačka: bod pro nejbližší odhad, při shodě pro všechny nejbližší.',
    'Dvě odpovědi na jednu otázku = špatně.',
    'Arch odevzdáte po kole, pak už nejde měnit.',
    'U osob stačí příjmení, pokud otázka neříká jinak.',
    'Žádné telefony, hodinky ani taháky.'
  ];

  /** Question types: what each needs. `validate` adds type-specific errors. */
  const QUESTION_TYPES = {
    open: { label: 'otevřená' },
    fill: {
      label: 'doplňovačka',
      validate(q, report) {
        if (!/_{3,}/.test(q.text)) report.warn('v doplňovačce chybí mezera ___ (tři podtržítka).');
      }
    },
    choice: {
      label: 'výběr',
      noAnswerField: true,
      validate(q, report) {
        if (q.options.length < 2) report.error('výběr potřebuje aspoň 2 možnosti (options = [ … ]).');
        if (q.options.length > LETTERS.length) report.error(`výběr může mít nejvýš ${LETTERS.length} možností.`);
        if (!q.correct.length) report.error('chybí správná odpověď (correct = "B").');
        for (const letter of q.correct) {
          const index = LETTERS.indexOf(letter);
          if (index < 0 || index >= q.options.length) report.error(`správná odpověď „${letter}“ není mezi možnostmi.`);
        }
      }
    },
    pairs: {
      label: 'dvojice',
      noAnswerField: true,
      validate(q, report) {
        if (!q.left.length || q.left.length !== q.right.length) report.error('left a right musí mít stejný počet položek.');
        if (q.pairs.length !== q.left.length) report.error('correct zapiš jako "1C 2D 3A 4B" pro všechny dvojice.');
        for (const [num, letter] of q.pairs) {
          if (num < 1 || num > q.left.length || LETTERS.indexOf(letter) >= q.right.length) report.error(`dvojice „${num}${letter}“ neexistuje.`);
        }
      }
    },
    image: { label: 'obrázek', media: true },
    video: { label: 'video', media: true },
    audio: { label: 'zvuk', media: true }
  };

  const asList = (value) => (value == null ? [] : Array.isArray(value) ? value : [value]);
  const asNumber = (value, fallback) => (Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : fallback);

  /** Collects errors/warnings with a readable location prefix. */
  function createReport() {
    const errors = [], warnings = [];
    return {
      errors, warnings,
      at(where) {
        return {
          error: (msg) => errors.push(`${where}: ${msg}`),
          warn: (msg) => warnings.push(`${where}: ${msg}`)
        };
      }
    };
  }

  function parseQuiz(text) {
    let data;
    try {
      data = SmolToml.parse(text);
    } catch (e) {
      const where = e.line ? `Řádek ${e.line}` : 'Soubor';
      const detail = e.message.split('\n')[0].replace(/^Invalid TOML document:\s*/, '');
      const hint = 'Zkontroluj, že je text v "uvozovkách" a každý řádek má tvar klíč = hodnota.';
      return { quiz: null, errors: [`${where}: chyba v zápisu (${detail}). ${hint}`], warnings: [] };
    }

    const report = createReport();
    const meta = data.quiz || {};
    const quiz = {
      title: meta.title || 'Kvízový večer',
      subtitle: meta.subtitle || '',
      timer: asNumber(meta.timer, 60),
      handinTimer: asNumber(meta.handin_timer, 60),
      rules: Array.isArray(meta.rules) && meta.rules.length ? meta.rules.map(String) : DEFAULT_RULES,
      showIntro: meta.show_intro !== false,
      showRules: meta.show_rules !== false,
      rounds: []
    };

    if (!data.quiz) report.at('Soubor').warn('chybí sekce [quiz] s názvem kvízu – použije se „Kvízový večer“.');
    const rounds = asList(data.round);
    if (!rounds.length) report.at('Soubor').error('kvíz nemá žádné kolo ([[round]]).');

    rounds.forEach((raw, i) => quiz.rounds.push(readRound(raw, i + 1, quiz, report)));

    return { quiz: report.errors.length ? null : quiz, errors: report.errors, warnings: report.warnings };
  }

  function readRound(raw, number, quiz, report) {
    const where = `Kolo ${number}`;
    const round = {
      number,
      title: raw.title || '',
      author: raw.author || '',
      topics: [],
      questions: [],   // all questions of the round in order, numbered 1…n
      guess: null
    };

    const topics = asList(raw.topic);
    if (!topics.length) report.at(where).error('kolo nemá žádné téma ([[round.topic]]).');
    if (raw.question) report.at(where).error('otázky patří pod téma: [[round.topic.question]], ne [[round.question]].');

    topics.forEach((rawTopic, t) => {
      const topic = { name: rawTopic.name || '', icon: rawTopic.icon || 'mug', questions: [] };
      const topicWhere = `${where} · ${topic.name || 'téma ' + (t + 1)}`;
      if (!rawTopic.name) report.at(topicWhere).error('téma nemá název (name = "…").');
      if (rawTopic.icon && !ICON_NAMES.includes(rawTopic.icon)) report.at(topicWhere).warn(`neznámá ikona „${rawTopic.icon}“. Možnosti: ${ICON_NAMES.join(', ')}.`);
      const questions = asList(rawTopic.question);
      if (!questions.length) report.at(topicWhere).error('téma nemá žádnou otázku ([[round.topic.question]]).');

      questions.forEach((rawQ) => {
        const q = readQuestion(rawQ, round.questions.length + 1, topic, quiz, report.at(`${where} · otázka ${round.questions.length + 1}`));
        topic.questions.push(q);
        round.questions.push(q);
      });
      round.topics.push(topic);
    });

    if (raw.guess && raw.guess.text) {
      round.guess = {
        text: String(raw.guess.text),
        answer: raw.guess.answer ?? '',
        note: raw.guess.note || '',
        timer: asNumber(raw.guess.timer, quiz.timer),
        topic: round.topics[round.topics.length - 1]
      };
      if (round.guess.answer === '') report.at(`${where} · tipovačka`).error('chybí answer = "…".');
    } else {
      report.at(where).warn('kolo nemá tipovačku ([round.guess]).');
    }
    return round;
  }

  function readQuestion(raw, number, topic, quiz, report) {
    const type = String(raw.type || 'open').toLowerCase();
    const def = QUESTION_TYPES[type];
    const q = {
      number,
      type,
      topic,
      text: String(raw.text || ''),
      answer: raw.answer ?? '',
      accept: raw.accept || '',
      note: raw.note || '',
      prompt: raw.prompt || '',
      timer: asNumber(raw.timer, quiz.timer),
      // choice
      options: asList(raw.options).map(String),
      correct: asList(raw.correct).map((x) => String(x).trim().toUpperCase()),
      // pairs
      left: asList(raw.left).map(String),
      right: asList(raw.right).map(String),
      pairs: [],
      // media
      file: raw.file || '',
      answerFile: raw.answer_file || '',
      start: asNumber(raw.start, 0),
      end: asNumber(raw.end, 0)
    };

    if (!def) {
      report.error(`neznámý typ „${raw.type}“. Povolené: ${Object.keys(QUESTION_TYPES).join(', ')}.`);
      return q;
    }
    if (type === 'pairs') {
      q.pairs = (String(raw.correct || '').toUpperCase().match(/\d+\s*[A-H]/g) || [])
        .map((p) => [Number(p.match(/\d+/)[0]), p.slice(-1)]);
    }
    if (!q.text) report.error('chybí text otázky (text = "…").');
    if (!def.noAnswerField && q.answer === '') report.error('chybí odpověď (answer = "…").');
    if (def.media && !q.file) report.error('chybí soubor (file = "…").');
    if (q.end && q.end <= q.start) report.error('konec ukázky (end) musí být za začátkem (start).');
    if (def.validate) def.validate(q, report);
    return q;
  }

  PQ.QUESTION_TYPES = QUESTION_TYPES;
  PQ.parseQuiz = parseQuiz;
})(window.PubQuiz);
