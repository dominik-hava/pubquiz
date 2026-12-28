# Pub kvíz

Prezentace hospodského kvízu v prohlížeči a editor kvízů. Jde používat dvěma způsoby:

- **jako webová stránka** (GitHub Pages) – nic se neinstaluje. Kvízy a média se ukládají do složky,
  kterou si člověk vybere ve svém počítači, nic se neodesílá na internet. Funguje v Chrome a Edge.
- **lokálně s Pythonem** – `start.command` nebo `python3 server.py --open`, kvízy jsou ve složce `quizzes/`
  vedle aplikace. Funguje v jakémkoli prohlížeči.

Aplikace pozná sama, jak běží: když odpovídá server.py, používá `quizzes/`, jinak se zeptá na složku.

## Webová verze (GitHub Pages)

Po každém pushi do `master` ji sestaví a zveřejní `.github/workflows/pages.yml`.
Jednou je potřeba na GitHubu zapnout **Settings → Pages → Source: GitHub Actions**.

Při první návštěvě aplikace požádá o složku na kvízy (třeba Dokumenty/Kvízy). Prohlížeč si ji pamatuje;
při další návštěvě stačí potvrdit přístup jedním kliknutím. Ve složce je stejná struktura jako v `quizzes/`,
takže kvízy jde mezi oběma verzemi přenášet obyčejným zkopírováním.

## Spuštění s Pythonem

- **macOS:** dvakrát klikni na `start.command` (poprvé možná pravým tlačítkem → Otevřít).
- **Jinde:** `python3 server.py --open` (Python 3.7+, jen standardní knihovna).

Na Macu je Python součástí Xcode Command Line Tools (`xcode-select --install`).

Otevře se úvodní obrazovka se všemi kvízy ze složky `quizzes/`. Vyber kvíz,
případně kolo, od kterého začít, a klikni **Spustit kvíz**. Po ruční úpravě souboru stačí **Načíst znovu**.

Server běží jen na tomhle počítači (`127.0.0.1`). Oproti `python3 -m http.server` umí
range requests, takže zvuk a video můžou začít uprostřed souboru (`start`, `end`).

## Editor kvízů

**Nový kvíz** na úvodní obrazovce otevře editor, **Upravit** otevře vybraný kvíz.

- vlevo obsah kvízu (kola → témata → otázky, tipovačka), vpravo formulář vybrané položky,
  uprostřed náhled snímku tak, jak bude na projektoru (přepínač Otázka / Odpověď),
- obrázek, zvuk nebo video stačí přetáhnout do pole – zkopíruje se do `quizzes/<kvíz>/`,
- **Uložit** (nebo Cmd+S) zapíše `quizzes/<kvíz>.toml`; chybějící věci jsou v obsahu označené tečkou.

Editor soubor při uložení přepíše celý, takže z něj zmizí komentáře (`# …`). Kdo chce psát
ručně, může dál vycházet z `kviz-sablona.toml`.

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

Odkaz je na úvodní obrazovce (`/arch.html`) → Vytisknout (A4). Jeden arch na tým a kolo.

## Vývoj

Svelte 5 + Vite. Sestavená aplikace je v `dist/` (je v gitu, aby šla spustit bez npm),
Python server ji jen servíruje a ukládá kvízy a média.

```sh
npm install
python3 server.py        # API a soubory z quizzes/ na :8000
npm run dev              # Vite na :5173, /api a /quizzes přeposílá na :8000
npm run build            # sestaví dist/ – po změně kódu commitni i dist/
```

| Složka | Co v ní je |
|---|---|
| `src/lib/quiz/` | načtení a kontrola TOML (`model.js`), pořadí snímků (`slides.js`) |
| `src/lib/storage/` | kde jsou kvízy uložené: `server.js` (server.py), `folder.svelte.js` (složka vybraná v prohlížeči), `storage.svelte.js` vybírá mezi nimi |
| `src/lib/slides/` | vykreslení snímků – sdílí je prezentace i náhled v editoru |
| `src/lib/present/` | prezentace: klávesy, časovač, ovládání médií |
| `src/lib/builder/` | editor: koncept kvízu a převod do TOML (`draft.js`), stav editoru (`store.svelte.js`), formuláře |
| `src/lib/home/` | úvodní obrazovka |
| `src/lib/ui/` | potvrzovací dialog, nápověda, celá obrazovka |
| `server.py` | statický server s range requests + API `GET /api/quizzes`, `PUT /api/quizzes/<soubor>.toml`, `POST /api/media/<kvíz>/<soubor>` |

Zápis přes API přijímá server jen z `localhost` s hlavičkou `X-Pubquiz: 1`, aby do složky nemohla zapisovat cizí stránka.
Čtení a ukládání kvízů jde jen přes `src/lib/storage/storage.svelte.js`, takže další způsob (např. aplikace v Tauri) znamená přidat jeden modul vedle `server.js` a `folder.svelte.js`.
