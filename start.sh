#!/usr/bin/env sh
# Sobe o Na Régua inteiro neste computador e abre no navegador.
set -eu
cd "$(dirname "$0")"

fail() { printf '\n%s\n' "$1" >&2; exit 1; }
password() { od -An -N"$1" -tx1 /dev/urandom | tr -d ' \n'; }

command -v docker >/dev/null 2>&1 || fail "Falta o Docker. Instale por https://docs.docker.com/get-docker/ e rode este arquivo de novo."
docker info >/dev/null 2>&1 || fail "O Docker está fechado ou ainda iniciando. Abra o programa e rode este arquivo de novo."

if [ ! -f .env ]; then
  if docker volume inspect naregua_pgdata >/dev/null 2>&1; then
    fail "Já existem dados salvos do Na Régua, mas o arquivo .env com a senha deles não está nesta pasta. Copie o .env da pasta antiga para cá."
  fi
  (umask 077; printf 'NAREGUA_DB_PASSWORD=%s\nNAREGUA_DEMO_PASSWORD=%s\nNAREGUA_PORT=8090\n' "$(password 24)" "$(password 6)" > .env)
  echo "Senhas criadas e guardadas em .env. Não apague esse arquivo."
fi

echo "Preparando o sistema. A primeira vez baixa tudo e leva alguns minutos..."
docker compose up -d --build --wait || fail "Não foi possível iniciar. Se a mensagem acima falar em 'port is already allocated', troque NAREGUA_PORT no arquivo .env e tente de novo."

address="http://$(docker compose port app 8080 | sed 's/^127\.0\.0\.1/localhost/')"
printf '\nPronto! Abra %s\n' "$address"
echo "Para ver a agenda do dono, entre em $address/entrar com demo@naregua.local. A senha está no arquivo .env, em NAREGUA_DEMO_PASSWORD."
if [ -z "${NAREGUA_NO_BROWSER:-}" ]; then
  if command -v open >/dev/null 2>&1; then open "$address" || true
  elif command -v xdg-open >/dev/null 2>&1; then xdg-open "$address" >/dev/null 2>&1 || true
  fi
fi
