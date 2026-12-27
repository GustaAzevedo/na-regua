# Sobe o Na Regua inteiro neste computador e abre no navegador.
Set-Location (Split-Path $PSScriptRoot)

function Stop-WithMessage($text) {
    Write-Host "`n$text" -ForegroundColor Yellow
    exit 1
}

function New-Password($size) {
    $bytes = New-Object byte[] $size
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    -join ($bytes | ForEach-Object { $_.ToString('x2') })
}

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    Stop-WithMessage "Falta o Docker Desktop. Instale por https://www.docker.com/products/docker-desktop/ , abra o programa e rode este arquivo de novo."
}
cmd /c "docker info >nul 2>&1"
if ($LASTEXITCODE -ne 0) {
    Stop-WithMessage "O Docker Desktop esta fechado ou ainda iniciando. Abra o programa, espere ficar 'running' e rode este arquivo de novo."
}

if (-not (Test-Path .env)) {
    cmd /c "docker volume inspect naregua_pgdata >nul 2>&1"
    if ($LASTEXITCODE -eq 0) {
        Stop-WithMessage "Ja existem dados salvos do Na Regua, mas o arquivo .env com a senha deles nao esta nesta pasta. Copie o .env da pasta antiga para ca."
    }
    [IO.File]::WriteAllText((Join-Path (Get-Location) '.env'), "NAREGUA_DB_PASSWORD=$(New-Password 24)`nNAREGUA_DEMO_PASSWORD=$(New-Password 6)`nNAREGUA_PORT=8090`n")
    Write-Host "Senhas criadas e guardadas em .env. Nao apague esse arquivo."
}

Write-Host "Preparando o sistema. A primeira vez baixa tudo e leva alguns minutos..."
docker compose up -d --build --wait
if ($LASTEXITCODE -ne 0) {
    Stop-WithMessage "Nao foi possivel iniciar. Se a mensagem acima falar em 'port is already allocated', troque NAREGUA_PORT no arquivo .env e tente de novo."
}

$address = 'http://' + ((docker compose port api 8080) -replace '^127\.0\.0\.1', 'localhost') + '/swagger-ui/index.html'
Write-Host "`nPronto! Abra $address" -ForegroundColor Green
Write-Host "Barbearia de exemplo: entre com demo@naregua.local. A senha esta no arquivo .env, em NAREGUA_DEMO_PASSWORD."
if (-not $env:NAREGUA_NO_BROWSER) { Start-Process $address }
