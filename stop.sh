#!/usr/bin/env sh
cd "$(dirname "$0")" && docker compose stop || exit 1
case "${LANG:-}" in
  pt*) echo "Na Régua parado. Seus dados continuam salvos. Para abrir de novo, use sh start.sh" ;;
  *) echo "Na Régua stopped. Your data stays saved. To open it again, use sh start.sh" ;;
esac
