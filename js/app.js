/* Pub kvíz – prezentace jednoho kola. Bez závislostí, otevři index.html v Chrome. */
(function () {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LETTERS = 'ABCDEFGH';
  const TYPES = ['otevrena', 'doplnovacka', 'vyber', 'dvojice', 'obrazek', 'video', 'zvuk'];
  const DEFAULT_RULES = [
    'Správná odpověď = 1 bod, špatná nic nebere. Půl bodu jen tam, kde to otázka uvádí.',
    'Tipovačka: bod pro nejbližší odhad, při shodě pro všechny nejbližší.',
    'Dvě odpovědi na jednu otázku = špatně.',
    'Arch odevzdáte po kole, pak už nejde měnit.',
    'U osob stačí příjmení, pokud otázka neříká jinak.',
    'Žádné telefony, hodinky ani taháky.'
  ];

  const stage = $('#stage');
  let quiz = null;          // parsed + normalised round
  let media = {};           // file name -> URL
  let slides = [];
  let cur = 0, step = 0;

  /* ── Icons ─────────────────────────────────────────────── */
  const ICON = {
    ball: '<circle cx="12" cy="12" r="10"/><path d="M12 7l4 3-1.5 4.5h-5L8 10z"/><path d="M12 2v5M16 10l5-2M14.5 14.5l3 5M9.5 14.5l-3 5M8 10L3 8"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>',
    flask: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/><path d="M7 15h10"/>',
    film: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M7 4v16M17 4v16M2 9h5M2 15h5M17 9h5M17 15h5"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
    music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    mug: '<path d="M5 8h10v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/><path d="M15 11h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2"/><path d="M5 8a3 3 0 0 1 3-4 3 3 0 0 1 5 0 3 3 0 0 1 2 4"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    swap: '<path d="M4 7h13l-3-3M20 17H7l3 3"/>',
    rules: '<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>'
  };
  const icon = (k, size, color, sw = 1.6, style = '') =>
    `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" style="${style}">${ICON[k]}</svg>`;
  const PATTERN = [['ball', -60, -60, 300], ['globe', 1640, 760, 420], ['flask', 1760, 260, 240], ['film', -40, 820, 240], ['book', 1250, -70, 200], ['music', 640, -50, 170]]
    .map(([k, x, y, s]) => icon(k, s, '#F4EFE3', 1.1, `position:absolute;left:${x}px;top:${y}px`).replace('<svg', '<svg class="pattern"')).join('');
  const PLAY = '<svg class="play" aria-hidden="true" width="60" height="60" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="#1D3A2B"/></svg>';
  const PAUSE = '<svg class="pause" aria-hidden="true" width="56" height="56" viewBox="0 0 24 24"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="#1D3A2B"/></svg>';
  const VPLAY = '<svg aria-hidden="true" width="70" height="70" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="#E9B949"/></svg>';

  /* ── Loading ───────────────────────────────────────────── */
  const asList = (v) => v == null ? [] : Array.isArray(v) ? v : [v];

  function normalise(d) {
    const warn = [], err = [];
    const q = {
      nazev: d.nazev || 'Kvízový večer', podnazev: d.podnazev || '',
      kolo: d.kolo ?? '', autor: d.autor || '', tema: d.tema || '',
      cas: Number(d.cas) || 60, casOdevzdani: Number(d.cas_odevzdani) || 60,
      pravidla: Array.isArray(d.pravidla) ? d.pravidla : DEFAULT_RULES,
      uvod: d.uvod !== false, ukazPravidla: d.zobrazit_pravidla !== false,
      otazky: [], tipovacka: null
    };
    const list = asList(d.otazka);
    if (!list.length) err.push('Kolo nemá žádnou otázku ([[otazka]]).');
    else if (list.length !== 10) warn.push(`Kolo má ${list.length} otázek (obvykle 10).`);
    let tema = q.tema;
    list.forEach((o, n) => {
      const no = n + 1, where = `Otázka ${no}`;
      const typ = String(o.typ || 'otevrena').toLowerCase();
      if (!TYPES.includes(typ)) err.push(`${where}: neznámý typ "${o.typ}". Povolené: ${TYPES.join(', ')}.`);
      if (!o.otazka) err.push(`${where}: chybí text otázky (otazka = "…").`);
      if (o.tema) tema = o.tema;
      const item = { ...o, typ, no, tema, cas: Number(o.cas) || q.cas };
      if (typ === 'vyber') {
        item.moznosti = asList(o.moznosti);
        if (item.moznosti.length < 2) err.push(`${where}: výběr potřebuje aspoň 2 možnosti.`);
        item.spravne = asList(o.spravne).map((x) => String(x).trim().toUpperCase());
        if (!item.spravne.length) err.push(`${where}: chybí spravne = "B".`);
        item.spravne.forEach((l) => { const k = LETTERS.indexOf(l); if (k < 0 || k >= item.moznosti.length) err.push(`${where}: správná odpověď "${l}" není mezi možnostmi.`); });
      } else if (typ === 'dvojice') {
        item.vlevo = asList(o.vlevo); item.vpravo = asList(o.vpravo);
        if (!item.vlevo.length || item.vlevo.length !== item.vpravo.length) err.push(`${where}: vlevo a vpravo musí mít stejný počet položek.`);
        item.pary = String(o.spravne || '').toUpperCase().match(/\d+\s*[A-H]/g)?.map((p) => [Number(p.match(/\d+/)[0]), p.slice(-1)]) || [];
        if (item.pary.length !== item.vlevo.length) err.push(`${where}: spravne zapiš jako "1C 2D 3A 4B" pro všechny dvojice.`);
      } else if (!o.odpoved) err.push(`${where}: chybí odpoved = "…".`);
      if (typ === 'doplnovacka' && !/_{3,}/.test(o.otazka || '')) warn.push(`${where}: v doplňovačce chybí mezera ___ (tři podtržítka).`);
      if (['obrazek', 'video', 'zvuk'].includes(typ)) {
        if (!o.soubor) err.push(`${where}: chybí soubor = "…".`);
        else if (!mediaUrl(o.soubor)) warn.push(`${where}: soubor "${o.soubor}" nebyl nalezen ve složce media/.`);
        if (o.soubor_odpoved && !mediaUrl(o.soubor_odpoved)) warn.push(`${where}: soubor "${o.soubor_odpoved}" nebyl nalezen.`);
      }
      q.otazky.push(item);
    });
    if (d.tipovacka && d.tipovacka.otazka) {
      q.tipovacka = { ...d.tipovacka, cas: Number(d.tipovacka.cas) || q.cas, tema };
      if (!d.tipovacka.odpoved && d.tipovacka.odpoved !== 0) err.push('Tipovačka: chybí odpoved.');
    } else warn.push('Kolo nemá tipovačku ([tipovacka]).');
    return { q, warn, err };
  }

  let httpMode = false;
  function mediaUrl(name) {
    if (!name) return null;
    if (httpMode) return 'media/' + String(name).split('/').map(encodeURIComponent).join('/');
    const base = String(name).split('/').pop().toLowerCase();
    return media[String(name).toLowerCase()] || media[base] || null;
  }

  function loadText(text, label) {
    let data;
    try { data = TOML.parse(text); }
    catch (e) { return report({ err: [`${label}: ${e.message}`], warn: [] }); }
    const r = normalise(data);
    quiz = r.err.length ? null : r.q;
    report(r, label);
  }

  function report(r, label) {
    const box = $('#report');
    const li = (arr, cls) => arr.map((t) => `<li class="${cls}">${esc(t)}</li>`).join('');
    let html = '<div class="report">';
    if (quiz) {
      const types = {};
      quiz.otazky.forEach((o) => { types[o.typ] = (types[o.typ] || 0) + 1; });
      const tems = [...new Set(quiz.otazky.map((o) => o.tema).filter(Boolean))];
      html += `<b>${esc(label)} je v pořádku.</b><span>Kolo ${esc(quiz.kolo)}${quiz.autor ? ' · ' + esc(quiz.autor) : ''} · ${quiz.otazky.length} otázek${quiz.tipovacka ? ' + tipovačka' : ''}${tems.length ? ' · témata: ' + esc(tems.join(', ')) : ''}</span>
        <span class="muted">${Object.entries(types).map(([k, v]) => `${v}× ${k}`).join(', ')}</span>`;
    } else html += '<b class="err">Kolo nejde spustit – oprav chyby v souboru:</b>';
    if (r.err.length || r.warn.length) html += `<ul>${li(r.err, 'err')}${li(r.warn, 'warn')}</ul>`;
    if (quiz) html += '<div class="btns" style="margin-top:8px"><button class="primary" id="go">Spustit kolo</button><button id="goFs">Spustit na celou obrazovku</button></div>';
    html += '</div>';
    box.innerHTML = html;
    if (quiz) {
      $('#go').onclick = () => start(false);
      $('#goFs').onclick = () => start(true);
    }
  }

  async function loadFiles(files) {
    httpMode = false;
    Object.values(media).forEach((u) => u.startsWith('blob:') && URL.revokeObjectURL(u));
    media = {};
    const tomls = [];
    for (const f of files) {
      const path = (f.webkitRelativePath || f._path || f.name).toLowerCase();
      if (path.endsWith('.toml')) tomls.push(f);
      else if (!f.name.startsWith('.')) { const u = URL.createObjectURL(f); media[f.name.toLowerCase()] = u; media[path] = u; }
    }
    if (!tomls.length) return report({ err: ['Ve složce není žádný .toml soubor.'], warn: [] });
    tomls.sort((a, b) => (a.name === 'kolo.toml' ? -1 : b.name === 'kolo.toml' ? 1 : a.name.localeCompare(b.name)));
    if (tomls.length > 1) {
      const box = $('#report');
      box.innerHTML = '<div class="report"><b>Ve složce je víc kol. Které spustit?</b><div class="btns">' +
        tomls.map((f, k) => `<button data-k="${k}">${esc(f.name)}</button>`).join('') + '</div></div>';
      box.querySelectorAll('button').forEach((b) => { b.onclick = async () => loadText(await tomls[b.dataset.k].text(), tomls[b.dataset.k].name); });
      return;
    }
    loadText(await tomls[0].text(), tomls[0].name);
  }

  $('#pickDir').onclick = () => $('#dirInput').click();
  $('#pickFile').onclick = () => $('#fileInput').click();
  $('#dirInput').onchange = (e) => loadFiles([...e.target.files]);
  $('#fileInput').onchange = async (e) => { const f = e.target.files[0]; if (f) { media = {}; httpMode = false; loadText(await f.text(), f.name); } };
  $('#loadSample').onclick = () => { media = {}; httpMode = false; loadText(window.SAMPLE_TOML || '', 'Ukázkové kolo'); };

  const drop = $('#drop');
  drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('over'); };
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = async (e) => {
    e.preventDefault(); drop.classList.remove('over');
    const out = [];
    const walk = (entry, path) => new Promise((res) => {
      if (entry.isFile) entry.file((f) => { f._path = path + f.name; out.push(f); res(); }, res);
      else if (entry.isDirectory) {
        const rd = entry.createReader(); const all = [];
        const next = () => rd.readEntries(async (ents) => {
          if (!ents.length) { for (const en of all) await walk(en, path + entry.name + '/'); res(); }
          else { all.push(...ents); next(); }
        }, res);
        next();
      } else res();
    });
    const items = [...(e.dataTransfer.items || [])].map((it) => it.webkitGetAsEntry && it.webkitGetAsEntry()).filter(Boolean);
    if (items.length) { for (const it of items) await walk(it, ''); loadFiles(out); }
    else loadFiles([...e.dataTransfer.files]);
  };

  // Served from a web server? Try ./kolo.toml automatically.
  if (location.protocol.startsWith('http')) {
    fetch('kolo.toml', { cache: 'no-store' }).then((r) => r.ok ? r.text() : null).then((t) => {
      if (!t) return;
      httpMode = true;
      loadText(t, 'kolo.toml');
    }).catch(() => {});
  }

  /* ── Slides ───────────────────────────────────────────── */
  function build() {
    const q = quiz; const s = [];
    if (q.uvod) s.push({ kind: 'title' });
    if (q.ukazPravidla) s.push({ kind: 'rules' });
    s.push({ kind: 'round' });
    let tema = q.otazky[0] ? q.otazky[0].tema : q.tema;
    q.otazky.forEach((o) => {
      if (o.tema && o.tema !== tema) { s.push({ kind: 'topic', tema: o.tema, from: o.no }); tema = o.tema; }
      s.push({ kind: 'q', o });
    });
    if (q.tipovacka) s.push({ kind: 'guess', o: q.tipovacka });
    s.push({ kind: 'handin' });
    s.push({ kind: 'answers' });
    q.otazky.forEach((o) => s.push({ kind: 'a', o, steps: 1 }));
    if (q.tipovacka) s.push({ kind: 'ga', o: q.tipovacka, steps: 1 });
    s.push({ kind: 'end' });
    return s;
  }

  const roundLabel = (tema) => `Kolo ${esc(quiz.kolo)}${tema ? ' · ' + esc(tema) : ''}`;
  const dots = (n) => '<div class="dots">' + Array.from({ length: 10 }, (_, k) => `<span class="${k < n ? 'on' : ''}"></span>`).join('') + '</div>';
  const qSize = (t, media) => { const n = String(t).length; const s = n < 40 ? 96 : n < 70 ? 84 : n < 110 ? 72 : n < 160 ? 60 : 52; return media ? Math.round(s * 0.85) : s; };
  const shell = (top, tab, content, cls = '') =>
    `<section class="slide">${PATTERN}<div class="top"><span>${top[0]}</span>${top[1] || ''}</div><div class="tab">${tab}</div><div class="card ${cls}">${content}</div></section>`;
  const solo = (content) => `<section class="slide center">${PATTERN}<div class="card solo">${content}</div></section>`;

  function fillText(o, answer) {
    const parts = String(o.otazka).split(/_{3,}/);
    const gap = answer ? `<span class="blank pre"></span><span class="chip inline reveal">${esc(o.odpoved)}</span>` : '<span class="blank"></span>';
    return parts.map(esc).join(gap);
  }

  function pills(o, mark) {
    const ok = new Set(o.spravne);
    return '<div class="grid2">' + o.moznosti.map((t, k) => {
      const l = LETTERS[k]; const st = mark ? (ok.has(l) ? 'ok' : 'off') : '';
      return `<div class="pill ${st}"><span class="l">${l}</span><span>${esc(t)}</span></div>`;
    }).join('') + '</div>';
  }

  function pairCols(o) {
    const col = (arr, lab) => '<div>' + arr.map((t, k) => `<div class="pill sm"><span class="l">${lab(k)}</span><span>${esc(t)}</span></div>`).join('') + '</div>';
    return `<div class="pairs">${col(o.vlevo, (k) => k + 1)}${col(o.vpravo, (k) => LETTERS[k])}</div>`;
  }

  function pairAnswer(o) {
    const rows = o.pary.map(([n, l]) => {
      const left = o.vlevo[n - 1], right = o.vpravo[LETTERS.indexOf(l)];
      return `<div class="pill sm ok"><span class="l">${n}</span><span>${esc(left)}</span><span class="arrow">→</span><span class="r">${esc(right)}</span><span class="l">${l}</span></div>`;
    }).join('');
    return `<div class="grid2 reveal">${rows}</div><p class="summary reveal">${o.pary.map(([n, l]) => n + l).join(' · ')}</p>`;
  }

  function mediaBlock(o, answer) {
    const file = answer && o.soubor_odpoved ? o.soubor_odpoved : o.soubor;
    const url = mediaUrl(file);
    if (o.typ === 'obrazek') return `<div class="frame">${url ? `<img src="${esc(url)}" alt="">` : `<span class="missing">Obrázek „${esc(file)}“ nebyl nalezen</span>`}</div>`;
    if (o.typ === 'video') return `<div class="frame video">${url ? `<video src="${esc(url)}" preload="auto" playsinline></video><div class="vplay">${VPLAY}</div><div class="vbar"><div class="track"><div class="fill"></div></div><span class="vt">0:00</span></div>` : `<span class="missing">Video „${esc(file)}“ nebylo nalezeno</span>`}</div>`;
    if (o.typ === 'zvuk') {
      const hs = [35, 60, 90, 50, 75, 100, 55, 80, 40, 70, 95, 60, 45, 85, 50, 70, 30, 65, 90, 50, 75, 40, 60, 85, 55, 35, 70, 50, 90, 45, 60, 80, 40, 55, 75, 35, 60, 50, 70, 40, 80, 50, 65, 35];
      return `<div class="player">${url ? `<audio src="${esc(url)}" preload="auto"></audio>` : ''}<button class="pbtn" aria-label="Přehrát">${PLAY}${PAUSE}</button><div class="bars">${hs.map((h) => `<i style="height:${h}px"></i>`).join('')}</div><span class="time">${url ? '0:00' : 'soubor nenalezen'}</span></div>`;
    }
    return '';
  }

  function render(i) {
    const sl = slides[i];
    const q = quiz;
    let html = '';
    switch (sl.kind) {
      case 'title':
        html = solo(`${icon('mug', 96, '#B8901F', 1.5)}<h1 class="big-title">${esc(q.nazev)}</h1>${q.podnazev ? `<p class="sub">${esc(q.podnazev)}</p>` : ''}`);
        break;
      case 'rules':
        html = `<section class="slide" style="padding:100px 160px">${PATTERN}<div class="tab" style="margin-top:0">Než začneme</div><div class="card" style="align-items:stretch;gap:44px;padding:64px 96px">
          <h1 style="font-size:100px;line-height:1">Pravidla</h1>
          <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:22px 72px;font-size:32px;line-height:1.3">${q.pravidla.map((r) => `<p style="display:flex;gap:18px"><span style="color:#B8901F">✦</span><span>${esc(r)}</span></p>`).join('')}</div></div></section>`;
        break;
      case 'round':
        html = solo(`<div class="iconring">${icon('mug', 96, '#1D3A2B', 1.6)}</div><p class="label">${esc(q.kolo)}. kolo</p><h1 class="big-title" style="font-size:120px">${esc(q.tema || 'Kolo ' + q.kolo)}</h1><p class="sub" style="font-size:36px">${q.autor ? 'Připravil ' + esc(q.autor) + ' · ' : ''}${q.otazky.length} otázek${q.tipovacka ? ' + tipovačka' : ''}</p>${topicsLine()}`);
        break;
      case 'topic':
        html = solo(`<div class="iconring">${icon('swap', 90, '#1D3A2B', 1.6)}</div><p class="label">Nové téma · od otázky ${sl.from}</p><h1 class="big-title" style="font-size:120px">${esc(sl.tema)}</h1>`);
        break;
      case 'q': html = renderQ(sl.o, false); break;
      case 'guess':
        html = shell([roundLabel(sl.o.tema), dots(10)], 'Tipovačka', `<h1 class="q" style="font-size:${qSize(sl.o.otazka) + 8}px">${esc(sl.o.otazka)}</h1><p class="note" style="color:var(--gold-ink);font-size:36px">Bod získá nejbližší odhad</p>`, 'guess');
        break;
      case 'handin':
        html = shell([`Konec ${esc(q.kolo)}. kola`, ''], 'Odevzdání', `<div class="row" style="gap:80px"><div class="text" style="gap:24px"><h1 style="font-size:140px;line-height:1">Odevzdejte<br>archy</h1><p class="sub" style="text-align:left">Archy sbíráme, pak hned odpovědi</p></div><div class="ring-slot"></div></div>`);
        break;
      case 'answers':
        html = solo(`<div class="iconring">${icon('check', 96, '#1D3A2B', 1.8)}</div><p class="label">${esc(q.kolo)}. kolo${q.tema ? ' · ' + esc(q.tema) : ''}</p><h1 class="big-title" style="font-size:120px">Odpovědi</h1><p class="sub" style="font-size:36px">Archy máme, teď správné odpovědi</p>`);
        break;
      case 'a': html = renderQ(sl.o, true); break;
      case 'ga':
        html = shell([`Odpovědi · kolo ${esc(q.kolo)}`, dots(10)], 'Tipovačka', `<p class="sub" style="font-size:46px">${esc(sl.o.otazka)}</p><span class="chip reveal">${esc(sl.o.odpoved)}</span>`, 'guess');
        break;
      case 'end':
        html = solo(`${icon('mug', 96, '#B8901F', 1.5)}<h1 class="big-title" style="font-size:120px">Konec ${esc(q.kolo)}. kola</h1><p class="sub">Díky! Další kolo za chvíli.</p>`);
        break;
    }
    stage.innerHTML = html;
    const slideEl = stage.firstElementChild;
    if (sl.steps && step < sl.steps) slideEl.classList.add('hidden-answer');
    if (sl.kind === 'handin') mountBigRing(slideEl.querySelector('.ring-slot'));
    wireMedia(slideEl);
  }

  function topicsLine() {
    const t = [...new Set(quiz.otazky.map((o) => o.tema).filter(Boolean))].filter((x) => x !== quiz.tema);
    return t.length ? `<p class="goldline" style="margin-top:14px">${t.map(esc).join(' · ')}</p>` : '';
  }

  function renderQ(o, answer) {
    const top = answer ? [`Odpovědi · kolo ${esc(quiz.kolo)}`, dots(o.no)] : [roundLabel(o.tema), dots(o.no)];
    const tab = (answer ? 'Odpověď ' : 'Otázka ') + o.no;
    const note = o.poznamka && !answer ? `<p class="note">${esc(o.poznamka)}</p>` : '';
    const also = answer && o.uznavame ? `<p class="note reveal">Uznáváme i: ${esc(o.uznavame)}</p>` : '';
    let c = '';
    switch (o.typ) {
      case 'doplnovacka':
        c = (o.zadani ? `<p class="label">${esc(o.zadani)}</p>` : '') +
          `<h1 class="q" style="font-size:${qSize(o.otazka) + 12}px">${fillText(o, answer)}</h1>` + note + also;
        break;
      case 'vyber':
        c = answer ? `<p class="sub" style="font-size:46px">${esc(o.otazka)}</p>${pills(o, true)}` :
          `<h1 class="q" style="font-size:${Math.min(qSize(o.otazka), 80)}px">${esc(o.otazka)}</h1>${pills(o, false)}${note}`;
        break;
      case 'dvojice':
        c = answer ? `<p class="sub" style="font-size:46px">${esc(o.otazka)}</p>${pairAnswer(o)}` :
          `<h1 class="q" style="font-size:${Math.min(qSize(o.otazka), 64)}px">${esc(o.otazka)}</h1>${pairCols(o)}${note || '<p class="note">Pište např. 1C, 2A…</p>'}`;
        break;
      case 'obrazek':
      case 'video':
        c = `<div class="row"><div class="text">${answer ? `<p class="sub" style="text-align:left;font-size:44px">${esc(o.otazka)}</p><span class="chip reveal" style="font-size:72px">${esc(o.odpoved)}</span>${also}` :
          `<h1 class="q left" style="font-size:${qSize(o.otazka, true)}px">${esc(o.otazka)}</h1>${note}`}</div>${mediaBlock(o, answer)}</div>`;
        break;
      case 'zvuk':
        c = answer ? `<p class="sub" style="font-size:46px">${esc(o.otazka)}</p><span class="chip reveal">${esc(o.odpoved)}</span>${also}${mediaBlock(o, true)}` :
          `<h1 class="q" style="font-size:${qSize(o.otazka)}px">${esc(o.otazka)}</h1>${mediaBlock(o, false)}${note}`;
        break;
      default: // otevrena
        c = answer ? `<p class="sub" style="font-size:46px">${esc(o.otazka)}</p><span class="chip reveal">${esc(o.odpoved)}</span>${also}` :
          `<h1 class="q" style="font-size:${qSize(o.otazka) + 8}px">${esc(o.otazka)}</h1>${note}`;
    }
    return shell(top, tab, c);
  }

  /* ── Media ─────────────────────────────────────────────── */
  let activeMedia = null;
  const fmt = (s) => { s = Math.max(0, Math.floor(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

  function wireMedia(root) {
    activeMedia = null;
    const el = root.querySelector('audio, video');
    if (!el) return;
    const o = slides[cur].o || {};
    const from = Number(o.od) || 0, to = Number(o.do) || 0;
    const host = root.querySelector('.card');
    const bars = [...root.querySelectorAll('.bars i')];
    const timeEl = root.querySelector('.time, .vt');
    const fillEl = root.querySelector('.vbar .fill');
    const len = () => (to || el.duration || 0) - from;
    const upd = () => {
      const p = len() > 0 ? Math.min(1, (el.currentTime - from) / len()) : 0;
      bars.forEach((b, k) => b.classList.toggle('on', k / bars.length < p));
      if (fillEl) fillEl.style.width = (p * 100) + '%';
      if (timeEl) timeEl.textContent = `${fmt(el.currentTime - from)} / ${fmt(len())}`;
      if (to && el.currentTime >= to) { el.pause(); el.currentTime = from; }
    };
    el.addEventListener('loadedmetadata', () => { if (from) el.currentTime = from; upd(); });
    el.addEventListener('timeupdate', upd);
    el.addEventListener('play', () => host.classList.add('playing-media'));
    el.addEventListener('pause', () => host.classList.remove('playing-media'));
    el.addEventListener('ended', () => { el.currentTime = from; });
    const btn = root.querySelector('.pbtn, .vplay');
    const toggle = () => { if (el.paused) el.play().catch(() => {}); else el.pause(); };
    if (btn) btn.addEventListener('click', toggle);
    if (el.tagName === 'VIDEO') el.addEventListener('click', toggle);
    activeMedia = { el, toggle };
  }

  function zoomImage() {
    const img = stage.querySelector('.frame img');
    if (!img) return false;
    const z = stage.querySelector('.zoom');
    if (z) { z.remove(); return true; }
    const d = document.createElement('div');
    d.className = 'zoom';
    d.innerHTML = `<img src="${esc(img.getAttribute('src'))}" alt="">`;
    stage.firstElementChild.appendChild(d);
    return true;
  }

  /* ── Navigation ───────────────────────────────────────── */
  function go(i, st = 0) {
    if (i < 0 || i >= slides.length) return;
    if (activeMedia) activeMedia.el.pause();
    cur = i; step = st;
    render(cur);
  }
  function next() {
    const sl = slides[cur];
    if (sl.steps && step < sl.steps) { step++; stage.firstElementChild.classList.remove('hidden-answer'); return; }
    go(cur + 1);
  }
  function prev() {
    const sl = slides[cur];
    if (sl.steps && step > 0) { step--; stage.firstElementChild.classList.add('hidden-answer'); return; }
    const p = slides[cur - 1]; go(cur - 1, p && p.steps ? p.steps : 0);
  }

  /* ── Timer ─────────────────────────────────────────────── */
  const C = 2 * Math.PI * 42;
  const ringHtml = (big) => `<div class="ring${big ? ' big' : ''}"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="trk" cx="50" cy="50" r="42"/><circle class="prg" cx="50" cy="50" r="42" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="0"/><circle class="disc" cx="50" cy="50" r="36"/></svg><span class="t"></span></div>`;
  const timer = { running: false, end: 0, total: 0, raf: 0, ring: null, holdT: 0, holding: false };

  function setRing(ring, left, total) {
    ring.querySelector('.t').textContent = fmt(Math.ceil(left));
    ring.querySelector('.prg').setAttribute('stroke-dashoffset', (C * (1 - Math.max(0, left) / total)).toFixed(1));
  }
  function mountBigRing(slot) {
    slot.outerHTML = ringHtml(true);
    const r = stage.querySelector('.ring.big');
    setRing(r, quiz.casOdevzdani, quiz.casOdevzdani);
  }
  function timerStart() {
    const sl = slides[cur];
    let ring = stage.querySelector('.ring.big');
    const total = sl.kind === 'handin' ? quiz.casOdevzdani : (sl.o && sl.o.cas) || quiz.cas;
    if (!ring) {
      const card = stage.querySelector('.card');
      if (!card) return;
      card.insertAdjacentHTML('beforeend', ringHtml(false));
      ring = card.lastElementChild;
    }
    ring.classList.remove('done', 'pop', 'holding');
    Object.assign(timer, { running: true, total, end: performance.now() + total * 1000, ring });
    const tick = () => {
      if (!timer.running) return;
      const left = (timer.end - performance.now()) / 1000;
      setRing(ring, left, total);
      if (left <= 0) return timerDone();
      timer.raf = requestAnimationFrame(tick);
    };
    tick();
  }
  function timerDone() {
    timer.running = false; holdEnd();
    const ring = timer.ring;
    beep();
    ring.classList.add('done');
    if (!ring.classList.contains('big')) setTimeout(() => ring.isConnected && ring.remove(), 3000);
  }
  function timerCancel() {
    timer.running = false; cancelAnimationFrame(timer.raf);
    const ring = timer.ring;
    ring.classList.remove('holding');
    if (ring.classList.contains('big')) { setRing(ring, timer.total, timer.total); return; }
    ring.classList.add('pop');
    setTimeout(() => ring.isConnected && ring.remove(), 400);
  }
  function holdStart() {
    if (!timer.running || timer.holding) return;
    timer.holding = true;
    timer.ring.classList.add('holding');
    timer.holdT = setTimeout(() => { timer.holding = false; timerCancel(); }, 3000);
  }
  function holdEnd() {
    clearTimeout(timer.holdT);
    if (timer.holding && timer.ring) timer.ring.classList.remove('holding');
    timer.holding = false;
  }
  function nudge() {
    const r = timer.ring; if (!r) return;
    r.classList.remove('nudge'); void r.offsetWidth; r.classList.add('nudge');
  }
  let actx = null;
  function beep() {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.28].forEach((d) => {
        const o = actx.createOscillator(), g = actx.createGain();
        o.frequency.value = 880; o.connect(g); g.connect(actx.destination);
        const t = actx.currentTime + d;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
        o.start(t); o.stop(t + 0.24);
      });
    } catch (e) {}
  }

  /* ── Keys ──────────────────────────────────────────────── */
  function onKey(e) {
    if (!document.body.classList.contains('playing')) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    if (k === 't' || k === 'T') {
      e.preventDefault();
      if (e.repeat) return;
      if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (er) {} }
      if (timer.running) holdStart(); else timerStart();
      return;
    }
    const navNext = ['ArrowRight', 'PageDown', 'ArrowDown'].includes(k);
    const navPrev = ['ArrowLeft', 'PageUp', 'ArrowUp', 'Backspace'].includes(k);
    if (k === ' ') {
      e.preventDefault();
      if (activeMedia) { activeMedia.toggle(); return; }
      if (timer.running) return nudge();
      return next();
    }
    if (navNext || navPrev) {
      e.preventDefault();
      if (timer.running) return nudge();
      const z = stage.querySelector('.zoom'); if (z) z.remove();
      return navNext ? next() : prev();
    }
    if (k === 'Enter') { e.preventDefault(); zoomImage(); return; }
    if (k === 'f' || k === 'F') { toggleFs(); return; }
    if (k === '?') { $('#help').classList.toggle('open'); return; }
    if (k === 'Escape') {
      const z = stage.querySelector('.zoom'); if (z) { z.remove(); return; }
      if (!timer.running) stop();
      return;
    }
    if (k === 'Home' && !timer.running) go(0);
    if (k === 'End' && !timer.running) go(slides.length - 1);
  }
  function onKeyUp(e) { if (e.key === 't' || e.key === 'T') holdEnd(); }
  document.addEventListener('keydown', onKey);
  document.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', holdEnd);

  function toggleFs() {
    try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); } catch (e) {}
  }

  /* ── Start / stop ─────────────────────────────────────── */
  function fit() {
    const s = Math.min(innerWidth / 1920, innerHeight / 1080);
    stage.style.transform = `translate(-50%, -50%) scale(${s})`;
  }
  window.addEventListener('resize', fit);

  function start(fs) {
    slides = build();
    document.body.classList.add('playing');
    fit();
    if (fs) toggleFs();
    go(0);
  }
  function stop() {
    if (activeMedia) activeMedia.el.pause();
    document.body.classList.remove('playing');
    stage.innerHTML = '';
  }

  let mouseT;
  document.addEventListener('mousemove', () => { document.body.classList.add('mouse'); clearTimeout(mouseT); mouseT = setTimeout(() => document.body.classList.remove('mouse'), 1500); });

  $('#help').innerHTML = $('.keys').outerHTML;
})();
