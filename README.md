# Pub kvíz

Prezentace hospodského kvízu. Čisté HTML + JavaScript, bez npm a bez internetu:
otevři `index.html` v Chrome (nebo Edge), klikni **Otevřít kvíz (.toml)** a vyber soubor s kvízem.

## Soubor s kvízem

Celý kvíz (libovolný počet kol) je v jednom `.toml` souboru, např. `silvestr.toml`.
Vzor se všemi typy otázek a poznámkami je v `kviz-sablona.toml`.

```toml
[quiz]                        # název, podnázev, časovače, pravidla
title = "Silvestrovský kvíz"

[[round]]                     # každé kolo
author = "Dom"

  [[round.topic]]             # téma v kole (může jich být víc)
  name = "Zeměpis"

    [[round.topic.question]]  # otázka
    type = "open"
    text = "Jak se jmenuje nejvyšší hora Slovenska?"
    answer = "Gerlachovský štít"

  [round.guess]               # tipovačka kola (za poslední otázkou kola)
  text = "Kolik schodů vede na vyhlídku Petřínské rozhledny?"
  answer = "299"
```

Typy otázek: `open`, `fill` (mezera `___`), `choice` (i víc správných), `pairs`, `image`, `video`, `audio`.
Obrázky, zvuky a videa patří do složky `media/` vedle `index.html` (`file = "pisen.mp3"`,
klidně i podsložka: `file = "silvestr/pisen.mp3"`).
Po otevření aplikace soubor zkontroluje: chyby v zápisu (s číslem řádku), chybějící odpovědi
a soubory v `media/`.

## Ovládání

| Klávesa | Co dělá |
|---|---|
| → · PageDown · mezerník | další snímek / odhalit odpověď |
| ← · PageUp | zpět |
| T | spustit časovač (dokud běží, snímky nejdou přepnout) |
| podržet T 3 s | zrušit časovač |
| mezerník | u zvuku a videa přehrát / pauza |
| Enter | obrázek přes celou obrazovku |
| F | celá obrazovka |
| Q · Esc | ukončit kvíz (potvrzuje se kliknutím myší) |
| ? | nápověda |

Pořadí v každém kole: úvod kola → otázky (před dalším tématem snímek „Nové téma“) → tipovačka
→ odevzdání archů → odpovědi → konec kola.

## Odpovědní arch

`arch.html` → Vytisknout (A4). Jeden arch na tým a kolo.

## Kód

Skripty se načítají v pořadí z `index.html` a přidávají se do jmenného prostoru `PubQuiz`
(ES moduly by z `file://` nefungovaly). Až pojede aplikace přes lokální server,
jde z nich jednoduše udělat `import` / `export`.

| Soubor | Co dělá |
|---|---|
| `js/vendor/smol-toml.js` | parser TOML ([smol-toml](https://github.com/squirrelchat/smol-toml), BSD-3) |
| `js/util.js` | escapování textu, ikony, formát času, cesty k médiím |
| `js/quiz-model.js` | načtení a kontrola `.toml`, typy otázek (`QUESTION_TYPES`) |
| `js/media-check.js` | kontrola, že soubory v `media/` existují |
| `js/slides.js` | z kvízu udělá seznam snímků (pořadí) |
| `js/views.js` | HTML každého druhu snímku a těla otázek / odpovědí |
| `js/media-player.js` | přehrávání zvuku a videa na snímku |
| `js/timer.js` | časovač (kroužek, podržení T, pípnutí) |
| `js/confirm-dialog.js` | dialog „Ukončit kvíz?“ |
| `js/presenter.js` | promítání: klávesy, navigace, odhalování odpovědí |
| `js/main.js` | úvodní obrazovka: otevření souboru, přehled, spuštění |
| `css/app.css` | vzhled; barvy v `:root` |

Nový typ otázky: přidej ho do `QUESTION_TYPES` v `quiz-model.js` a jeho vzhled
do `questionBody` / `answerBody` ve `views.js`.

Font Kreon je přibalený (SIL OFL, `fonts/OFL.txt`).
