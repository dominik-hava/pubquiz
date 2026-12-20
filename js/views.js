/**
 * HTML for every slide kind. Each view gets (slide, quiz) and returns a string.
 * All quiz text goes through `esc()`. Layout pieces (shell, card, dots…) are at the top,
 * then one function per slide kind, then the question / answer bodies per question type.
 */
(function (PQ) {
  'use strict';

  const { LETTERS, escapeHtml: esc, icon, mediaUrl, roundsWord } = PQ.util;
  const INK = '#1D3A2B', GOLD_INK = '#B8901F';

  /* ── Layout pieces ─────────────────────────────────────── */

  const BACKGROUND_ICONS = [['ball', -60, -60, 300], ['globe', 1640, 760, 420], ['flask', 1760, 260, 240], ['film', -40, 820, 240], ['book', 1250, -70, 200], ['music', 640, -50, 170]]
    .map(([name, x, y, size]) => icon(name, size, '#F4EFE3', 1.1, `class="pattern" style="left:${x}px;top:${y}px"`))
    .join('');

  /** Round progress: dots up to 15 questions, otherwise "3 / 20". */
  function progress(current, total) {
    if (total > 15) return `<span class="progress-text">${current} / ${total}</span>`;
    const dots = Array.from({ length: total }, (_, i) => `<span class="${i < current ? 'on' : ''}"></span>`).join('');
    return `<div class="dots">${dots}</div>`;
  }

  /** Standard slide: label bar on top, gold tab, white card. */
  function cardSlide({ label, right = '', tab, body, cardClass = '' }) {
    return `<section class="slide">${BACKGROUND_ICONS}
      <div class="top"><span>${label}</span>${right}</div>
      <div class="tab">${tab}</div>
      <div class="card ${cardClass}">${body}</div>
    </section>`;
  }

  /** Centered single card (intros, round end). */
  function soloSlide(body) {
    return `<section class="slide center">${BACKGROUND_ICONS}<div class="card solo">${body}</div></section>`;
  }

  const iconRing = (name) => `<div class="icon-ring">${icon(name, 96, INK, 1.6)}</div>`;

  /** Font size by text length, so long questions still fit. */
  function questionSize(text, withMedia = false) {
    const n = String(text).length;
    const size = n < 40 ? 96 : n < 70 ? 84 : n < 110 ? 72 : n < 160 ? 60 : 52;
    return withMedia ? Math.round(size * 0.85) : size;
  }

  const roundLabel = (round, topic) => `Kolo ${round.number}${topic && topic.name ? ' · ' + esc(topic.name) : ''}`;
  const topicNames = (round) => round.topics.map((t) => t.name).filter(Boolean);

  /* ── Slide kinds ───────────────────────────────────────── */

  const VIEWS = {
    intro: (s, quiz) => soloSlide(`
      ${icon('mug', 96, GOLD_INK, 1.5)}
      <h1 class="title">${esc(quiz.title)}</h1>
      ${quiz.subtitle ? `<p class="sub">${esc(quiz.subtitle)}</p>` : ''}
      <p class="gold-line">${quiz.rounds.length} ${roundsWord(quiz.rounds.length)}</p>`),

    rules: (s, quiz) => `<section class="slide rules">${BACKGROUND_ICONS}
      <div class="tab">Než začneme</div>
      <div class="card">
        <h1>Pravidla</h1>
        <div class="rules-grid">${quiz.rules.map((r) => `<p><span class="star">✦</span><span>${esc(r)}</span></p>`).join('')}</div>
      </div></section>`,

    'round-intro': ({ round }) => {
      const names = topicNames(round);
      const heading = round.title || names.join(' · ') || `Kolo ${round.number}`;
      const extraTopics = round.title && names.length ? `<p class="gold-line">${names.map(esc).join(' · ')}</p>` : '';
      const count = `${round.questions.length} otázek${round.guess ? ' + tipovačka' : ''}`;
      return soloSlide(`
        ${iconRing(round.topics[0] ? round.topics[0].icon : 'mug')}
        <p class="label">${round.number}. kolo</p>
        <h1 class="title medium">${esc(heading)}</h1>
        <p class="sub small">${round.author ? 'Připravil ' + esc(round.author) + ' · ' : ''}${count}</p>
        ${extraTopics}`);
    },

    topic: ({ topic }) => soloSlide(`
      ${iconRing(topic.icon)}
      <p class="label">Nové téma · od otázky ${topic.questions[0].number}</p>
      <h1 class="title medium">${esc(topic.name)}</h1>`),

    question: ({ round, topic, question }) => cardSlide({
      label: roundLabel(round, topic),
      right: progress(question.number, round.questions.length),
      tab: `Otázka ${question.number}`,
      body: questionBody(question)
    }),

    guess: ({ round, question }) => cardSlide({
      label: roundLabel(round, question.topic),
      right: progress(round.questions.length, round.questions.length),
      tab: 'Tipovačka',
      cardClass: 'guess',
      body: `<h1 class="q" style="font-size:${questionSize(question.text) + 8}px">${esc(question.text)}</h1>
             <p class="note gold">${esc(question.note || 'Bod získá nejbližší odhad')}</p>`
    }),

    handin: ({ round }) => cardSlide({
      label: `Konec ${round.number}. kola`,
      tab: 'Odevzdání',
      body: `<div class="row"><div class="text">
               <h1 class="handin-title">Odevzdejte<br>archy</h1>
               <p class="sub left">Archy sbíráme, pak hned odpovědi</p>
             </div><div class="timer-slot"></div></div>`
    }),

    'answers-intro': ({ round }) => soloSlide(`
      ${iconRing('check')}
      <p class="label">${round.number}. kolo</p>
      <h1 class="title medium">Odpovědi</h1>
      <p class="sub small">Archy máme, teď správné odpovědi</p>`),

    answer: ({ round, question }) => cardSlide({
      label: `Odpovědi · kolo ${round.number}`,
      right: progress(question.number, round.questions.length),
      tab: `Odpověď ${question.number}`,
      body: answerBody(question)
    }),

    'guess-answer': ({ round, question }) => cardSlide({
      label: `Odpovědi · kolo ${round.number}`,
      right: progress(round.questions.length, round.questions.length),
      tab: 'Tipovačka',
      cardClass: 'guess',
      body: `<p class="sub question-small">${esc(question.text)}</p><span class="chip reveal">${esc(question.answer)}</span>`
    }),

    'round-end': ({ round, isLast }) => soloSlide(`
      ${icon(isLast ? 'flag' : 'mug', 96, GOLD_INK, 1.5)}
      <h1 class="title medium">${isLast ? 'Konec kvízu' : `Konec ${round.number}. kola`}</h1>
      <p class="sub">${isLast ? 'Díky za hru!' : 'Další kolo za chvíli.'}</p>`)
  };

  /* ── Question bodies (what teams see while answering) ───── */

  function questionBody(q) {
    const note = q.note ? `<p class="note">${esc(q.note)}</p>` : '';
    switch (q.type) {
      case 'fill':
        return `${q.prompt ? `<p class="label">${esc(q.prompt)}</p>` : ''}
                <h1 class="q" style="font-size:${questionSize(q.text) + 12}px">${fillText(q, false)}</h1>${note}`;
      case 'choice':
        return `<h1 class="q" style="font-size:${Math.min(questionSize(q.text), 80)}px">${esc(q.text)}</h1>${choiceGrid(q, false)}${note}`;
      case 'pairs':
        return `<h1 class="q" style="font-size:${Math.min(questionSize(q.text), 64)}px">${esc(q.text)}</h1>${pairColumns(q)}
                ${note || '<p class="note">Pište např. 1C, 2A…</p>'}`;
      case 'image':
      case 'video':
        return `<div class="row"><div class="text">
                  <h1 class="q left" style="font-size:${questionSize(q.text, true)}px">${esc(q.text)}</h1>${note}
                </div>${mediaBlock(q, q.file)}</div>`;
      case 'audio':
        return `<h1 class="q" style="font-size:${questionSize(q.text)}px">${esc(q.text)}</h1>${mediaBlock(q, q.file)}${note}`;
      default: // open
        return `<h1 class="q" style="font-size:${questionSize(q.text) + 8}px">${esc(q.text)}</h1>${note}`;
    }
  }

  /* ── Answer bodies (question first, answer on the next press) ── */

  function answerBody(q) {
    const accepted = q.accept ? `<p class="note reveal">Uznáváme i: ${esc(q.accept)}</p>` : '';
    const questionSmall = `<p class="sub question-small">${esc(q.text)}</p>`;
    const chip = `<span class="chip reveal">${esc(q.answer)}</span>`;
    switch (q.type) {
      case 'fill':
        return `${q.prompt ? `<p class="label">${esc(q.prompt)}</p>` : ''}
                <h1 class="q" style="font-size:${questionSize(q.text) + 12}px">${fillText(q, true)}</h1>${accepted}`;
      case 'choice':
        return questionSmall + choiceGrid(q, true);
      case 'pairs':
        return questionSmall + pairAnswer(q);
      case 'image':
      case 'video':
        return `<div class="row"><div class="text">
                  <p class="sub left question-small">${esc(q.text)}</p>
                  <span class="chip reveal medium">${esc(q.answer)}</span>${accepted}
                </div>${mediaBlock(q, q.answerFile || q.file)}</div>`;
      case 'audio':
        return questionSmall + chip + accepted + mediaBlock(q, q.answerFile || q.file);
      default:
        return questionSmall + chip + accepted;
    }
  }

  /* ── Per-type pieces ───────────────────────────────────── */

  /** "Bez práce nejsou ___." with a gold line, or the answer in its place. */
  function fillText(q, withAnswer) {
    const gap = withAnswer
      ? '<span class="blank before-reveal"></span><span class="chip inline reveal">' + esc(q.answer) + '</span>'
      : '<span class="blank"></span>';
    return String(q.text).split(/_{3,}/).map(esc).join(gap);
  }

  function choiceGrid(q, showCorrect) {
    const correct = new Set(q.correct);
    const pills = q.options.map((text, i) => {
      const letter = LETTERS[i];
      const state = showCorrect ? (correct.has(letter) ? 'correct' : 'wrong') : '';
      return `<div class="pill ${state}"><span class="letter">${letter}</span><span>${esc(text)}</span></div>`;
    });
    return `<div class="grid-2">${pills.join('')}</div>`;
  }

  function pairColumns(q) {
    const column = (items, mark) => '<div>' + items.map((text, i) =>
      `<div class="pill small"><span class="letter">${mark(i)}</span><span>${esc(text)}</span></div>`).join('') + '</div>';
    return `<div class="pairs">${column(q.left, (i) => i + 1)}${column(q.right, (i) => LETTERS[i])}</div>`;
  }

  function pairAnswer(q) {
    const rows = q.pairs.map(([num, letter]) => `
      <div class="pill small correct">
        <span class="letter">${num}</span><span>${esc(q.left[num - 1])}</span>
        <span class="arrow">→</span><span class="strong">${esc(q.right[LETTERS.indexOf(letter)])}</span><span class="letter">${letter}</span>
      </div>`).join('');
    return `<div class="grid-2 reveal">${rows}</div><p class="summary reveal">${q.pairs.map(([n, l]) => n + l).join(' · ')}</p>`;
  }

  const WAVEFORM = [35, 60, 90, 50, 75, 100, 55, 80, 40, 70, 95, 60, 45, 85, 50, 70, 30, 65, 90, 50, 75, 40, 60, 85, 55, 35, 70, 50, 90, 45, 60, 80, 40, 55, 75, 35, 60, 50, 70, 40, 80, 50, 65, 35];
  const PLAY_DARK = '<svg class="icon-play" aria-hidden="true" width="60" height="60" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="#1D3A2B"/></svg>';
  const PAUSE_DARK = '<svg class="icon-pause" aria-hidden="true" width="56" height="56" viewBox="0 0 24 24"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="#1D3A2B"/></svg>';
  const PLAY_GOLD = '<svg aria-hidden="true" width="70" height="70" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="#E9B949"/></svg>';

  /** Image frame, video frame or audio player. Missing files show a short note in place. */
  function mediaBlock(q, file) {
    const url = esc(mediaUrl(file));
    if (q.type === 'image') {
      return `<div class="frame"><img src="${url}" alt="" data-missing="Obrázek „${esc(file)}“ nebyl nalezen"></div>`;
    }
    if (q.type === 'video') {
      return `<div class="frame video">
        <video src="${url}" preload="auto" playsinline data-missing="Video „${esc(file)}“ nebylo nalezeno"></video>
        <button class="video-play" aria-label="Přehrát">${PLAY_GOLD}</button>
        <div class="video-bar"><div class="track"><div class="fill"></div></div><span class="media-time">0:00</span></div>
      </div>`;
    }
    return `<div class="player">
      <audio src="${url}" preload="auto" data-missing="soubor nenalezen"></audio>
      <button class="play-button" aria-label="Přehrát">${PLAY_DARK}${PAUSE_DARK}</button>
      <div class="waveform">${WAVEFORM.map((h) => `<i style="height:${h}px"></i>`).join('')}</div>
      <span class="media-time">0:00</span>
    </div>`;
  }

  function renderSlide(slide, quiz) {
    const view = VIEWS[slide.kind];
    if (!view) throw new Error(`Neznámý druh snímku: ${slide.kind}`);
    return view(slide, quiz);
  }

  PQ.renderSlide = renderSlide;
})(window.PubQuiz);
