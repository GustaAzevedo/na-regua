#!/usr/bin/env sh
# Starts the whole system on this computer and opens it in the browser.
set -eu
cd "$(dirname "$0")"

say() { case "${LANG:-}" in pt*) printf '%s\n' "$2" ;; *) printf '%s\n' "$1" ;; esac; }
fail() { printf '\n' >&2; say "$1" "$2" >&2; exit 1; }
password() { od -An -N"$1" -tx1 /dev/urandom | tr -d ' \n'; }
# A value that comes from outside, such as a secret of the pipeline, wins. Without one, a random value is created.
value() { eval "given=\${$1:-}"; if [ -n "$given" ]; then printf '%s' "$given"; else password "$2"; fi; }
# A secret that does not exist arrives empty, and would hide the value in .env.
for name in NAREGUA_DB_PASSWORD NAREGUA_APP_DB_PASSWORD NAREGUA_DEMO_PASSWORD; do
  eval "given=\${$name:-}"
  [ -n "$given" ] || unset "$name"
done

command -v docker >/dev/null 2>&1 || fail "Docker is missing. Install it from https://docs.docker.com/get-docker/ and run this file again." \
  "Falta o Docker. Instale por https://docs.docker.com/get-docker/ e rode este arquivo de novo."
docker info >/dev/null 2>&1 || fail "Docker is closed or still starting. Open it and run this file again." \
  "O Docker está fechado ou ainda iniciando. Abra o programa e rode este arquivo de novo."

if [ ! -f .env ]; then
  if docker volume inspect naregua_pgdata >/dev/null 2>&1; then
    fail "There is saved data from Na Régua, but the .env file with its password is not in this folder. Copy the .env from the old folder to this one." \
      "Já existem dados salvos do Na Régua, mas o arquivo .env com a senha deles não está nesta pasta. Copie o .env da pasta antiga para cá."
  fi
  (umask 077; printf 'NAREGUA_DB_PASSWORD=%s\nNAREGUA_APP_DB_PASSWORD=%s\nNAREGUA_DEMO_PASSWORD=%s\nNAREGUA_PORT=8090\n' "$(value NAREGUA_DB_PASSWORD 24)" "$(value NAREGUA_APP_DB_PASSWORD 24)" "$(value NAREGUA_DEMO_PASSWORD 6)" > .env)
  say "Passwords created and saved in .env. Do not delete this file." "Senhas criadas e guardadas em .env. Não apague esse arquivo."
elif ! grep -q '^NAREGUA_APP_DB_PASSWORD=.' .env; then
  printf '\nNAREGUA_APP_DB_PASSWORD=%s\n' "$(value NAREGUA_APP_DB_PASSWORD 24)" >> .env
fi

say "Preparing the system. The first time downloads everything and takes a few minutes..." "Preparando o sistema. A primeira vez baixa tudo e leva alguns minutos..."
docker compose up -d --build --wait db api app || fail "Could not start. If the message above says 'port is already allocated', change NAREGUA_PORT in the .env file and try again." \
  "Não foi possível iniciar. Se a mensagem acima falar em 'port is already allocated', troque NAREGUA_PORT no arquivo .env e tente de novo."

address="http://$(docker compose port app 8080 | sed 's/^127\.0\.0\.1/localhost/')"
printf '\n'
say "Ready! Open $address" "Pronto! Abra $address"
say "To see the owner's agenda, sign in at $address/sign-in as demo@naregua.local. The password is in the .env file, in NAREGUA_DEMO_PASSWORD." \
  "Para ver a agenda do dono, entre em $address/sign-in com demo@naregua.local. A senha está no arquivo .env, em NAREGUA_DEMO_PASSWORD."
if [ -z "${NAREGUA_NO_BROWSER:-}" ]; then
  if command -v open >/dev/null 2>&1; then open "$address" || true
  elif command -v xdg-open >/dev/null 2>&1; then xdg-open "$address" >/dev/null 2>&1 || true
  fi
fi
