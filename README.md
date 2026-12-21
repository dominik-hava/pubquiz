# Pub kvíz

Prezentace hospodského kvízu v prohlížeči. Žádné npm ani internet, jen Python 3 na spuštění malého serveru.

## Spuštění

- **macOS:** dvakrát klikni na `start.command` (poprvé možná pravým tlačítkem → Otevřít).
- **Jinde:** `python3 server.py --open` (Python 3.7+, jen standardní knihovna).

Na Macu je Python součástí Xcode Command Line Tools (`xcode-select --install`).

Otevře se úvodní obrazovka se všemi kvízy ze složky `quizzes/`. Vyber kvíz,
případně kolo, od kterého začít, a klikni **Spustit kvíz**. Po úpravě souboru stačí **Načíst znovu**.

Server běží jen na tomhle počítači (`127.0.0.1`). Oproti `python3 -m http.server` umí
range requests, takže zvuk a video můžou začít uprostřed souboru (`start`, `end`).

## Kvízy

Každý kvíz je jeden `.toml` soubor ve složce `quizzes/` a může mít libovolný počet kol.
Vzor se všemi typy otázek je v `kviz-sablona.toml`.

```toml
[quiz]
title = "Silvestrovský kvíz"

[[round]]
author = "Dom"

  [[round.topic]]
  name = "Zeměpis"

    [[round.topic.question]]
    type = "open"
    text = "Jak se jmenuje nejvyšší hora Slovenska?"
    answer = "Gerlachovský štít"

  [round.guess]
  text = "Kolik schodů vede na vyhlídku Petřínské rozhledny?"
  answer = "299"
```

Typy otázek: `open`, `fill` (mezera `___`), `choice` (i víc správných), `pairs`, `image`, `video`, `audio`.

Obrázky, zvuky a videa patří do podsložky se jménem kvízu:

```
quizzes/
  silvestr.toml
  silvestr/
    pisen.mp3          → file = "silvestr/pisen.mp3"
```

Aplikace při výběru kvízu ukáže chyby (s číslem řádku), chybějící odpovědi i soubory, které nenašla.
Obsah složky `quizzes/` je v `.gitignore`, aby otázky neskončily v repozitáři.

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

## Odpovědní arch

`arch.html` → Vytisknout (A4). Jeden arch na tým a kolo.

## Kód

ES moduly bez build kroku, vstupní bod je `js/main.js`.

| Soubor | Co dělá |
|---|---|
| `server.py` | lokální server (jen standardní knihovna Pythonu): soubory, výpis složek, range requests |
| `js/main.js` | úvodní obrazovka: seznam kvízů, detail, spuštění |
| `js/quiz-library.js` | najde `.toml` v `quizzes/`, načte je a zkontroluje média |
| `js/quiz-model.js` | převod a kontrola TOML, typy otázek (`QUESTION_TYPES`) |
| `js/slides.js` | pořadí snímků |
| `js/views.js` | HTML snímků a těla otázek / odpovědí |
| `js/presenter.js` | promítání: klávesy, navigace, odhalování odpovědí |
| `js/timer.js` | časovač |
| `js/media-player.js` | přehrávání zvuku a videa |
| `js/confirm-dialog.js` | dialog „Ukončit kvíz?“ |
| `js/util.js` | escapování, ikony, čas, české tvary slov |
| `js/vendor/smol-toml/` | parser TOML ([smol-toml](https://github.com/squirrelchat/smol-toml) 1.9.1, BSD-3) |
| `css/app.css` | vzhled; barvy v `:root` |

Nový typ otázky: přidej ho do `QUESTION_TYPES` v `quiz-model.js` a jeho vzhled
do `questionBody` / `answerBody` ve `views.js`.

Font Kreon je přibalený (SIL OFL, `fonts/OFL.txt`).
