#!/bin/bash
# Double-click on macOS to start the quiz in the browser.
cd "$(dirname "$0")"

if command -v node >/dev/null 2>&1; then
  node server.js --open
elif command -v python3 >/dev/null 2>&1; then
  echo "Node.js není nainstalovaný, spouštím záložní server v Pythonu."
  echo "(U videa a zvuku s nastaveným začátkem nemusí fungovat přetáčení.)"
  (sleep 1 && open "http://localhost:8000/") &
  python3 -m http.server 8000 --bind 127.0.0.1
else
  echo "Chybí Node.js. Stáhni ho z https://nodejs.org a spusť tenhle soubor znovu."
  read -r -p "Stiskni Enter pro zavření."
fi
