# Starts the whole system on this computer and opens it in the browser.
Set-Location (Split-Path $PSScriptRoot)
$portuguese = (Get-UICulture).Name -like 'pt*'

# Messages in Portuguese have no accents because older consoles break them.
function Say($english, $inPortuguese) { if ($portuguese) { $inPortuguese } else { $english } }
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
    Stop-WithMessage (Say "Docker Desktop is missing. Install it from https://www.docker.com/products/docker-desktop/ , open it and run this file again." `
        "Falta o Docker Desktop. Instale por https://www.docker.com/products/docker-desktop/ , abra o programa e rode este arquivo de novo.")
}
cmd /c "docker info >nul 2>&1"
if ($LASTEXITCODE -ne 0) {
    Stop-WithMessage (Say "Docker Desktop is closed or still starting. Open it, wait until it is running and run this file again." `
        "O Docker Desktop esta fechado ou ainda iniciando. Abra o programa, espere ele terminar e rode este arquivo de novo.")
}

$settings = Join-Path (Get-Location) '.env'
if (-not (Test-Path $settings)) {
    cmd /c "docker volume inspect naregua_pgdata >nul 2>&1"
    if ($LASTEXITCODE -eq 0) {
        Stop-WithMessage (Say "There is saved data from Na Regua, but the .env file with its password is not in this folder. Copy the .env from the old folder to this one." `
            "Ja existem dados salvos do Na Regua, mas o arquivo .env com a senha deles nao esta nesta pasta. Copie o .env da pasta antiga para ca.")
    }
    [IO.File]::WriteAllText($settings, "NAREGUA_DB_PASSWORD=$(New-Password 24)`nNAREGUA_APP_DB_PASSWORD=$(New-Password 24)`nNAREGUA_DEMO_PASSWORD=$(New-Password 6)`nNAREGUA_PORT=8090`n")
    Write-Host (Say "Passwords created and saved in .env. Do not delete this file." "Senhas criadas e guardadas em .env. Nao apague esse arquivo.")
} elseif (-not (Select-String -Path $settings -Pattern '^NAREGUA_APP_DB_PASSWORD=.' -Quiet)) {
    [IO.File]::AppendAllText($settings, "`nNAREGUA_APP_DB_PASSWORD=$(New-Password 24)`n")
}

Write-Host (Say "Preparing the system. The first time downloads everything and takes a few minutes..." "Preparando o sistema. A primeira vez baixa tudo e leva alguns minutos...")
docker compose up -d --build --wait db api app
if ($LASTEXITCODE -ne 0) {
    Stop-WithMessage (Say "Could not start. If the message above says 'port is already allocated', change NAREGUA_PORT in the .env file and try again." `
        "Nao foi possivel iniciar. Se a mensagem acima falar em 'port is already allocated', troque NAREGUA_PORT no arquivo .env e tente de novo.")
}

$address = 'http://' + ((docker compose port app 8080) -replace '^127\.0\.0\.1', 'localhost')
Write-Host (Say "`nReady! Open $address" "`nPronto! Abra $address") -ForegroundColor Green
Write-Host (Say "To see the owner's agenda, sign in at $address/sign-in as demo@naregua.local. The password is in the .env file, in NAREGUA_DEMO_PASSWORD." `
    "Para ver a agenda do dono, entre em $address/sign-in com demo@naregua.local. A senha esta no arquivo .env, em NAREGUA_DEMO_PASSWORD.")
if (-not $env:NAREGUA_NO_BROWSER) { Start-Process $address }
