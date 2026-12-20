/**
 * Start screen: open a .toml quiz file, show what was loaded (and what to fix),
 * pick where to start and launch the presenter.
 */
(function (PQ) {
  'use strict';

  const { escapeHtml: esc, roundsWord } = PQ.util;
  const $ = (selector) => document.querySelector(selector);

  const presenter = new PQ.Presenter({
    stage: $('#stage'),
    dialog: new PQ.ConfirmDialog($('#quit-dialog')),
    help: $('#help'),
    onQuit: () => $('#start').focus()
  });

  // The in-quiz help (key ?) shows the same key list as the start screen.
  const keyList = $('#keys').cloneNode(true);
  keyList.removeAttribute('id');
  $('#help').appendChild(keyList);

  let loadedQuiz = null;
  let loadedName = '';

  $('#open-quiz').addEventListener('click', () => $('#quiz-file').click());
  $('#quiz-file').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = ''; // allow opening the same file again after editing it
    if (file) await loadQuiz(await file.text(), file.name);
  });

  async function loadQuiz(text, name) {
    const { quiz, errors, warnings } = PQ.parseQuiz(text);
    loadedQuiz = quiz;
    loadedName = name;
    showReport({ errors, warnings, checkingMedia: Boolean(quiz) });
    if (!quiz) return;
    const missing = await PQ.checkMediaFiles(quiz);
    if (loadedQuiz === quiz) showReport({ errors, warnings: warnings.concat(missing), checkingMedia: false });
  }

  function showReport({ errors, warnings, checkingMedia }) {
    const list = (items, cls) => items.map((t) => `<li class="${cls}">${esc(t)}</li>`).join('');
    const quiz = loadedQuiz;
    let html = '';

    if (quiz) {
      html += `<p><b>${esc(loadedName)}</b> je načtený: <b>${esc(quiz.title)}</b>, ${quiz.rounds.length} ${roundsWord(quiz.rounds.length)}.</p>`;
      html += '<ol class="rounds">' + quiz.rounds.map((r) => {
        const topics = r.topics.map((t) => esc(t.name)).join(' · ');
        return `<li>${topics || 'bez tématu'}${r.author ? ` <span class="muted">(${esc(r.author)})</span>` : ''} – ${r.questions.length} otázek${r.guess ? ' + tipovačka' : ''}</li>`;
      }).join('') + '</ol>';
    } else {
      html += '<p class="error"><b>Kvíz nejde spustit – oprav v souboru tyto chyby:</b></p>';
    }

    if (errors.length || warnings.length) html += `<ul class="issues">${list(errors, 'error')}${list(warnings, 'warning')}</ul>`;
    if (checkingMedia) html += '<p class="muted">Kontroluji soubory ve složce media/…</p>';

    if (quiz) {
      const options = [`<option value="0">Od začátku</option>`]
        .concat(quiz.rounds.map((r, i) => `<option value="r${i}">Od ${r.number}. kola</option>`)).join('');
      html += `<div class="start-row">
        <label for="start-at">Začít</label><select id="start-at">${options}</select>
        <button class="primary" id="start-button">Spustit na celou obrazovku</button>
      </div>`;
    }

    const box = $('#report');
    box.innerHTML = html;
    box.hidden = false;
    if (quiz) $('#start-button').addEventListener('click', startQuiz);
  }

  function startQuiz() {
    const choice = $('#start-at').value;
    presenter.start(loadedQuiz, 0);
    if (choice.startsWith('r')) presenter.show(loadedQuiz.rounds[Number(choice.slice(1))].firstSlide);
    PQ.Presenter.toggleFullscreen();
  }

  // The mouse pointer hides during the show and comes back when it moves.
  let pointerTimeout = 0;
  document.addEventListener('mousemove', () => {
    document.body.classList.add('pointer-visible');
    clearTimeout(pointerTimeout);
    pointerTimeout = setTimeout(() => document.body.classList.remove('pointer-visible'), 1500);
  });
})(window.PubQuiz);
