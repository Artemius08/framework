#!/bin/bash
# Встановлює або оновлює «Клітинку» на Alwaysdata. Запуск: див. ALWAYSDATA.md.
set -euo pipefail
main() {
  local repo=${KLITYNKA_REPO:-https://github.com/Artemius08/framework} branch=${KLITYNKA_BRANCH:-claude/project-thread-xcxbd4}
  local code="$HOME/klitynka-code" data="$HOME/klitynka-data" tty=${KLITYNKA_TTY:-/dev/tty}
  export NODEJS_VERSION=24
  mkdir -p "$data"; chmod 700 "$data"
  if [ -d "$code/.git" ]; then
    echo "Оновлюю сайт…"
    git -C "$code" fetch -q --depth 1 --filter=blob:none origin "$branch"
    git -C "$code" reset -q --hard FETCH_HEAD
  else
    echo "Завантажую сайт, це кілька хвилин…"
    rm -rf "$code"
    git clone -q --depth 1 --filter=blob:none --no-checkout --branch "$branch" "$repo" "$code"
    git -C "$code" sparse-checkout set --no-cone '/klitynka/' '!/klitynka/tools/' '!/klitynka/test/'
    git -C "$code" checkout -q --no-progress "$branch"
  fi
  cd "$code/klitynka"
  # Потрібно лише для листів і чернеток від ШІ. Не вийде — сайт працюватиме без них.
  npm ci --omit=dev --no-audit --no-fund --loglevel=error >/dev/null 2>&1 || echo "Додаткові бібліотеки не встановилися. Сайт працюватиме, але без листів і чернеток від ШІ."
  if [ ! -f "$data/settings.env" ]; then
    local login pass
    echo; echo "Створімо ваш кабінет власника на сайті."
    while :; do
      read -r -p "Логін, латинськими літерами: " login <"$tty"
      read -r -p "Пароль, від 8 символів (його буде видно): " pass <"$tty"
      if OWNER_LOGIN="$login" OWNER_PASSWORD="$pass" node --input-type=module -e "
        import { isWeak } from './server/auth.js';
        const { OWNER_LOGIN: l, OWNER_PASSWORD: p } = process.env;
        const bad = !/^[a-z0-9._@-]{3,60}\$/i.test(l) ? 'Логін: 3–60 латинських літер, цифр або знаків . _ - @' : p.length < 8 || p.length > 100 ? 'Пароль: від 8 до 100 символів' : /[\"\\\\]/.test(p) ? 'Пароль не може містити знаки \" і \\\\' : isWeak(p, l) ? 'Цей пароль надто легко вгадати' : '';
        if (bad) { console.log(bad + '. Спробуйте ще раз.'); process.exit(1); }"; then break; fi
    done
    (umask 077; printf 'OWNER_LOGIN="%s"\nOWNER_PASSWORD="%s"\n' "$login" "$pass" >"$data/settings.env")
    echo; echo "Готово. Тепер у панелі Alwaysdata відкрийте Web > Sites, шестірня біля сайту, і вкажіть:"
    echo; echo "Type:"; echo "Node.js"
    echo; echo "Command:"; echo "node --max-old-space-size=160 $code/klitynka/deploy/alwaysdata.mjs"
    echo; echo "Working directory:"; echo "$code/klitynka"
    echo; echo "Environment:"; echo "NODEJS_VERSION=24"
  else
    echo "Готово. Тепер у панелі Alwaysdata відкрийте Web > Sites і натисніть біля сайту кнопку перезапуску (дві стрілки по колу)."
  fi
}
# Усе в одній функції: якщо завантаження скрипту обірветься, він не виконається наполовину.
main "$@"
