#!/bin/bash
# Double-click on macOS to start the quiz in the browser.
cd "$(dirname "$0")"

if command -v python3 >/dev/null 2>&1; then
  python3 server.py --open
else
  echo "Chybí Python 3. Na Macu ho nainstaluješ příkazem: xcode-select --install"
  read -r -p "Stiskni Enter pro zavření."
fi
