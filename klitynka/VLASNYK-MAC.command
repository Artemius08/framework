#!/bin/bash
cd "$(dirname "$0")" || exit 1
export PATH="$PATH:/usr/local/bin:/opt/homebrew/bin"
if ! command -v node >/dev/null; then
  echo "Не знайдено Node.js. Установіть версію LTS з https://nodejs.org і запустіть цей файл ще раз."
  open https://nodejs.org/en/download
  exit 1
fi
if [ ! -f data/klitynka.db ]; then echo "Спершу запустіть START-MAC.command, потім цей файл."; exit 1; fi
node --disable-warning=ExperimentalWarning server/owner-cli.js
