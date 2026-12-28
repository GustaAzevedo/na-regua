@echo off
cd /d "%~dp0"
docker compose stop
if errorlevel 1 (
  echo Could not stop. Is Docker Desktop open?
  echo Nao foi possivel parar. O Docker Desktop esta aberto?
) else (
  echo Na Regua stopped. Your data stays saved. To open it again, use start.bat.
  echo Na Regua parado. Seus dados continuam salvos. Para abrir de novo, use start.bat.
)
pause
