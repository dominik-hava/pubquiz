# Pub kvíz

Prezentace jednoho kvízového kola. Čisté HTML + JavaScript, bez npm a bez internetu:
stačí otevřít `index.html` v Chrome (nebo Edge).

## Jak připravit kolo

1. Zkopíruj celou složku.
2. Uprav `kolo.toml` – je v něm ukázka každého typu otázky s poznámkami.
3. Obrázky, zvuky a videa dej do složky `media/` a v `kolo.toml` na ně odkaž (`soubor = "pisen.mp3"`).
4. Otevři `index.html` → **Otevřít složku s kolem** → vyber tuhle složku.
   Aplikace soubor zkontroluje (chybějící odpovědi, soubory, překlepy v typu) a ukáže, co opravit.

Typy otázek: `otevrena`, `doplnovacka` (mezera = `___`), `vyber` (i víc správných),
`dvojice`, `obrazek`, `video`, `zvuk`. Na konci kola `[tipovacka]`.
Téma se může během kola změnit: stačí u otázky napsat `tema = "…"`.

## Ovládání

| Klávesa | Co dělá |
|---|---|
| → · PageDown · mezerník | další snímek / odhalit odpověď |
| ← · PageUp | zpět |
| T | spustit časovač (dokud běží, snímky nejdou přepnout) |
| podržet T 3 s | zrušit časovač |
| mezerník | u zvuku a videa přehrát / pauza |
| Enter | obrázek přes celou obrazovku |
| F | celá obrazovka · Esc zpět na úvod · ? nápověda |

Prezentační ovladač (klikr) posílá PageDown/PageUp, takže funguje taky.

## Pořadí snímků

Úvod → pravidla → úvod kola → otázky 1–10 (při změně tématu snímek „Nové téma“)
→ tipovačka → odevzdání archů (velký časovač) → odpovědi 1–10 + tipovačka → konec kola.
Úvod a pravidla jdou vypnout v `kolo.toml` (`uvod = false`, `zobrazit_pravidla = false`).

## Odpovědní arch

`arch.html` → Vytisknout (A4). Jeden arch na tým a kolo.

## Vzhled

Barvy a velikosti jsou nahoře v `css/app.css`. Font Kreon je přibalený (licence SIL OFL, `fonts/OFL.txt`).

## Volitelně: lokální server

Když složku spustíš přes server (`python3 -m http.server` ve složce a pak `http://localhost:8000`),
načte se `kolo.toml` a `media/` automaticky bez vybírání složky.
