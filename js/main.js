import { escapeHtml as esc, roundsWord, questionsWord, errorsWord } from './util.js';
import { loadAllQuizzes, findMissingMedia, QUIZ_FOLDER } from './quiz-library.js';
import { Presenter, toggleFullscreen } from './presenter.js';
import { ConfirmDialog } from './confirm-dialog.js';

const $ = (selector) => document.querySelector(selector);

const quizList = $('#quiz-list');
const details = $('#quiz-details');
let entries = [];
let selected = null;

const presenter = new Presenter({
  stage: $('#stage'),
  dialog: new ConfirmDialog($('#quit-dialog')),
  help: $('#help'),
  onQuit: () => $('#start-button')?.focus()
});

const keyList = $('#keys').cloneNode(true);
keyList.removeAttribute('id');
$('#help').appendChild(keyList);

$('#reload').addEventListener('click', refresh);
refresh();

async function refresh() {
  if (location.protocol === 'file:') {
    showListMessage(`Aplikace musí běžet přes lokální server, jinak prohlížeč nesmí číst složku ${QUIZ_FOLDER}. Spusť <b>start.command</b> (nebo <code>python3 server.py</code>) a otevři adresu, kterou vypíše.`);
    return;
  }

  showListMessage('Načítám kvízy…');
  try {
    entries = await loadAllQuizzes();
  } catch (error) {
    showListMessage(esc(error.message));
    return;
  }

  if (!entries.length) {
    showListMessage(`Ve složce <b>${QUIZ_FOLDER}</b> není žádný .toml soubor. Zkopíruj tam <b>kviz-sablona.toml</b> a uprav ho.`);
    return;
  }

  const previousFile = selected ? selected.fileName : null;
  renderList();
  const previous = entries.find((entry) => entry.fileName === previousFile);
  const firstPlayable = entries.find((entry) => entry.quiz);
  select(previous || firstPlayable || entries[0]);
}

function showListMessage(html) {
  quizList.innerHTML = `<p class="message">${html}</p>`;
  details.hidden = true;
  selected = null;
}

function renderList() {
  quizList.innerHTML = '';
  for (const entry of entries) {
    const button = document.createElement('button');
    button.className = 'quiz-item';
    button.setAttribute('role', 'radio');
    button.innerHTML = quizItemHtml(entry);
    button.addEventListener('click', () => select(entry));
    entry.button = button;
    quizList.appendChild(button);
  }
}

function quizItemHtml({ fileName, quiz, errors }) {
  if (!quiz) {
    return `<span class="name">${esc(fileName)}</span><span class="meta error">${errors.length} ${errorsWord(errors.length)} – nejde spustit</span>`;
  }
  const roundCount = quiz.rounds.length;
  const subtitle = quiz.subtitle ? ` · ${esc(quiz.subtitle)}` : '';
  return `<span class="name">${esc(quiz.title)}</span><span class="meta">${roundCount} ${roundsWord(roundCount)}${subtitle} · ${esc(fileName)}</span>`;
}

async function select(entry) {
  selected = entry;
  for (const item of entries) {
    item.button.setAttribute('aria-checked', String(item === entry));
  }
  renderDetails(entry, entry.quiz ? 'checking' : 'done');

  if (!entry.quiz) return;
  if (!entry.missingMedia) entry.missingMedia = await findMissingMedia(entry.quiz);
  if (selected === entry) renderDetails(entry, 'done');
}

function renderDetails(entry, mediaState) {
  const { quiz, errors } = entry;
  const warnings = entry.warnings.concat(entry.missingMedia || []);
  let html = '';

  if (quiz) {
    html += `<h2>${esc(quiz.title)}</h2><ol class="rounds">${quiz.rounds.map(roundLineHtml).join('')}</ol>`;
  } else {
    html += `<h2>${esc(entry.fileName)}</h2><p class="error"><b>Kvíz nejde spustit – oprav v souboru tyto chyby:</b></p>`;
  }

  if (errors.length || warnings.length) {
    const errorItems = errors.map((text) => `<li class="error">${esc(text)}</li>`).join('');
    const warningItems = warnings.map((text) => `<li class="warning">${esc(text)}</li>`).join('');
    html += `<ul class="issues">${errorItems}${warningItems}</ul>`;
  }
  if (mediaState === 'checking') html += '<p class="muted">Kontroluji obrázky, zvuky a videa…</p>';

  if (quiz) {
    const roundOptions = quiz.rounds.map((round, index) => `<option value="${index}">Od ${round.number}. kola</option>`).join('');
    html += `<div class="start-row">
      <label for="start-at">Začít</label>
      <select id="start-at"><option value="">Od začátku</option>${roundOptions}</select>
      <button class="btn primary" id="start-button">Spustit kvíz</button>
    </div>`;
  }

  details.innerHTML = html;
  details.hidden = false;
  if (quiz) $('#start-button').addEventListener('click', () => startQuiz(quiz));
}

function roundLineHtml(round) {
  const topics = round.topics.map((topic) => esc(topic.name)).join(' · ') || 'bez tématu';
  const author = round.author ? ` <span class="muted">(${esc(round.author)})</span>` : '';
  const guess = round.guess ? ' + tipovačka' : '';
  const count = round.questions.length;
  return `<li>${topics}${author} – ${count} ${questionsWord(count)}${guess}</li>`;
}

function startQuiz(quiz) {
  const roundIndex = $('#start-at').value;
  presenter.start(quiz);
  if (roundIndex !== '') presenter.show(quiz.rounds[Number(roundIndex)].firstSlide);
  toggleFullscreen();
}

let pointerTimeout = 0;
document.addEventListener('mousemove', () => {
  document.body.classList.add('pointer-visible');
  clearTimeout(pointerTimeout);
  pointerTimeout = setTimeout(() => document.body.classList.remove('pointer-visible'), 1500);
});
