<#
  Démarre toute l'application LabSphere sur ce PC (Windows PowerShell).

  Usage, depuis la racine du dépôt :
      powershell -ExecutionPolicy Bypass -File infra/local/start-all.ps1

  Étapes : Docker Desktop -> PostgreSQL/Keycloak/RabbitMQ/Redis -> gateway et
  6 microservices (un conteneur chacun) -> site (Vite). Aucun mot de passe
  n'est affiché ni copié. Option -Java : services lancés sans conteneur, pour
  déboguer (il faut alors un JDK 21). Option -SiemLogs : les conteneurs écrivent
  aussi les fichiers lus par le SIEM (voir infra/observability/start.ps1).
  Les journaux sont écrits dans .labsphere-local/logs (dossier ignoré par Git).
#>
param(
  [string]$Project = 'labsphere-local-uca',
  [switch]$Build,
  [switch]$Java,
  [switch]$SiemLogs
)

$ErrorActionPreference = 'Stop'
if ($Java -and $SiemLogs) { throw 'Le SIEM lit les journaux des conteneurs : -Java et -SiemLogs sont incompatibles.' }
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
Set-Location $repo
$logs = Join-Path $repo '.labsphere-local\logs'
New-Item -ItemType Directory -Force $logs | Out-Null

function Step($text) { Write-Host "`n==> $text" -ForegroundColor Cyan }
function DockerUp { cmd /c 'docker info >nul 2>&1'; $LASTEXITCODE -eq 0 }
function Listening($port) {
  [bool](Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)
}
function WaitFor($label, [scriptblock]$ready, $seconds) {
  $deadline = (Get-Date).AddSeconds($seconds)
  while ((Get-Date) -lt $deadline) {
    if (& $ready) { Write-Host "    $label : OK" -ForegroundColor Green; return }
    Start-Sleep -Seconds 3
  }
  throw "$label : pas prêt après $seconds s. Voir $logs"
}

# 1. Docker Desktop ---------------------------------------------------------
Step 'Docker Desktop'
if (-not (DockerUp)) {
  $exe = Join-Path $env:LOCALAPPDATA 'Programs\DockerDesktop\Docker Desktop.exe'
  if (-not (Test-Path $exe)) { $exe = Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe' }
  if (-not (Test-Path $exe)) { throw 'Docker Desktop est introuvable : installez-le ou lancez-le à la main.' }
  Write-Host '    Lancement de Docker Desktop (1 à 2 minutes)...'
  Start-Process $exe -WindowStyle Hidden
  WaitFor 'Docker' { DockerUp } 240
} else {
  Write-Host '    Docker : déjà démarré' -ForegroundColor Green
}

# 1 bis. Ports de LabSphere libres ? -----------------------------------------
# D'autres projets Docker (redémarrés automatiquement) peuvent occuper 8080/8081.
$blocked = foreach ($port in 5173, 8080, 8081, 8082, 8083, 8084, 8085, 8086, 8087, 1025, 8025) {
  docker ps --format '{{.Names}} {{.Ports}}' |
    Where-Object { $_ -notlike 'labsphere-local*' -and $_ -match "[:\]]$port->" } |
    ForEach-Object { [pscustomobject]@{ Port = $port; Name = ($_ -split ' ')[0] } }
}
if ($blocked) {
  foreach ($item in $blocked) {
    Write-Host "    Port $($item.Port) occupé par le conteneur '$($item.Name)' d'un autre projet." -ForegroundColor Yellow
  }
  $names = ($blocked | Select-Object -ExpandProperty Name -Unique) -join ' '
  Write-Host "    Arrêtez-le(s) avec :  docker stop $names" -ForegroundColor Yellow
  Write-Host "    (pour les relancer plus tard :  docker start $names)" -ForegroundColor Yellow
  throw 'Ports de LabSphere occupés par un autre projet.'
}

# 2. PostgreSQL, Keycloak, RabbitMQ, Redis -----------------------------------
Step "Dépendances Docker (projet $Project)"
py -3 infra/local/dev.py --project $Project up
if ($LASTEXITCODE -ne 0) { throw 'Les conteneurs ne démarrent pas (voir le message ci-dessus).' }

# 3. Capture des e-mails de test ------------------------------------------------
# Un programme local, joint par notification-service via host.docker.internal.
if (-not (Listening 1025)) {
  $smtpScript = Join-Path $repo 'infra/local/smtp_capture.py'
  Start-Process -FilePath python -WorkingDirectory $repo -WindowStyle Hidden `
    -ArgumentList '-B', ('"' + $smtpScript + '"'), '--project', $Project `
    -RedirectStandardOutput "$logs\smtp.log" -RedirectStandardError "$logs\smtp.err.log"
  WaitFor 'SMTP de capture local' { Listening 1025 } 30
}

# 4. Gateway et microservices -----------------------------------------------------
if (-not $Java) {
  Step 'Gateway et 6 microservices (un conteneur par service)'
  foreach ($port in 8080, 8082, 8083, 8084, 8085, 8086, 8087) {
    $owner = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue |
      ForEach-Object { Get-Process -Id $_.OwningProcess -ErrorAction SilentlyContinue } |
      Where-Object { $_.ProcessName -eq 'java' }
    if ($owner) { throw "Un service Java tourne encore sur le port $port : lancez d'abord stop-all.ps1." }
  }
  # Première fois : 10 à 20 minutes (Maven dans Docker). Ensuite, seuls les services modifiés sont reconstruits.
  $siemOption = @(if ($SiemLogs) { '--siem-logs' })
  py -3 infra/local/apps.py --project $Project up @siemOption
  if ($LASTEXITCODE -ne 0) { throw 'Les microservices ne démarrent pas (voir le message ci-dessus).' }
} else {
py -3 infra/local/apps.py --project $Project down
if ($LASTEXITCODE -ne 0) { throw 'Les conteneurs des microservices ne peuvent pas être arrêtés.' }
Step 'Services Java (sans conteneur)'
$services = @(
  @{ name = 'equipment-service';   port = 8082; secrets = 'EQUIPMENT_SECRETS_DIR' },
  @{ name = 'maintenance-service'; port = 8083; secrets = 'MAINTENANCE_SECRETS_DIR' },
  @{ name = 'calibration-service'; port = 8084; secrets = 'CALIBRATION_SECRETS_DIR' },
  @{ name = 'stock-service';       port = 8085; secrets = 'STOCK_SECRETS_DIR' },
  @{ name = 'document-service';    port = 8086; secrets = 'DOCUMENT_SECRETS_DIR' },
  @{ name = 'notification-service'; port = 8087; secrets = 'NOTIFICATION_SECRETS_DIR' },
  @{ name = 'api-gateway';         port = 8080; secrets = $null }
)

$missing = $services | Where-Object { -not (Test-Path "backend/$($_.name)/target/$($_.name)-0.1.0-SNAPSHOT.jar") }
if ($Build -or $missing) {
  Write-Host '    Compilation Maven (quelques minutes)...'
  .\mvnw.cmd -B -ntp -q -DskipTests -pl backend/api-gateway,backend/equipment-service,backend/maintenance-service,backend/calibration-service,backend/stock-service,backend/document-service,backend/notification-service -am package
  if ($LASTEXITCODE -ne 0) { throw 'La compilation Maven a échoué.' }
}

# Spring exige un chemin se terminant par "/" (pas "\") pour les secrets.
$secretDir = ((Resolve-Path ".labsphere-local\$Project\secrets").Path -replace '\\', '/') + '/'

# Panne -> stock : la maintenance publie « pièce utilisée » dans RabbitMQ et le
# stock la décompte. Même configuration que la CI (infra/local/ci_piece_used.py).
py -3 infra/compose/rabbitmq/provision_alerts.py --project $Project
if ($LASTEXITCODE -ne 0) { throw 'La file RabbitMQ « pièce utilisée » ne peut pas être préparée.' }
$env:PIECE_USED_DELIVERY_ENABLED = 'true'
$env:NOTIFICATION_DELIVERY_ENABLED = 'true'
$env:SPRING_MAIL_HOST = '127.0.0.1'
$env:SPRING_MAIL_PORT = '1025'
$env:SPRING_MAIL_PROPERTIES_MAIL_SMTP_STARTTLS_ENABLE = 'false'
$env:SPRING_MAIL_PROPERTIES_MAIL_SMTP_STARTTLS_REQUIRED = 'false'
$env:NOTIFICATION_MAIL_ENABLED = 'true'
$env:NOTIFICATION_MAIL_FROM = 'labsphere@development.invalid'
$env:DOCUMENT_STORAGE_DIR = Join-Path $repo ".labsphere-local\$Project\documents"
$env:RABBITMQ_HOST = '127.0.0.1'

foreach ($svc in $services) {
  if ($svc.secrets) { Set-Item "env:$($svc.secrets)" $secretDir }
}

foreach ($svc in $services) {
  if (Listening $svc.port) { Write-Host "    $($svc.name) : déjà démarré" -ForegroundColor Green; continue }
  Start-Process -FilePath java -WorkingDirectory $repo -WindowStyle Hidden `
    -ArgumentList '-Xmx320m', '-jar', ('"' + (Join-Path $repo "backend/$($svc.name)/target/$($svc.name)-0.1.0-SNAPSHOT.jar") + '"'), '--server.address=127.0.0.1' `
    -RedirectStandardOutput "$logs\$($svc.name).log" -RedirectStandardError "$logs\$($svc.name).err.log"
}
foreach ($svc in $services) {
  $port = $svc.port
  WaitFor $svc.name { try { (Invoke-RestMethod "http://127.0.0.1:$port/actuator/health" -TimeoutSec 4).status -eq 'UP' } catch { $false } } 180
}
}

# 5. Comptes de démonstration (idempotent) ---------------------------------------
Step 'Comptes de démonstration'
py -3 infra/local/role_demo.py --project $Project 2>&1 |
  Where-Object { $_ -match '^(demo-|ROLE_DEMO)' } | ForEach-Object { Write-Host "    $($_ -replace ';.*$','')" }

# 6. Site web ---------------------------------------------------------------------------
Step 'Site web (Vite)'
Set-Location (Join-Path $repo 'frontend')
if (-not (Test-Path 'node_modules')) {
  Write-Host '    Installation des dépendances npm (première fois)...'
  npm.cmd ci --ignore-scripts
}
if (Listening 5173) {
  Write-Host '    Site : déjà démarré' -ForegroundColor Green
} else {
  Start-Process -FilePath npm.cmd -WorkingDirectory (Get-Location).Path -WindowStyle Hidden `
    -ArgumentList 'run', 'dev', '--', '--strictPort' `
    -RedirectStandardOutput "$logs\frontend.log" -RedirectStandardError "$logs\frontend.err.log"
  WaitFor 'Site' { Listening 5173 } 60
}
Set-Location $repo

Write-Host "`nTout est prêt : http://localhost:5173" -ForegroundColor Green
Write-Host "Courrier de test (jamais envoyé) : http://127.0.0.1:8025"
Write-Host "Comptes de test : demo-equipment-director, demo-quality, demo-pole-manager, demo-equipment-technician, demo-user"
Write-Host "Mots de passe : .labsphere-local\$Project\equipment-demo\<compte>_password"
Write-Host "Pour tout arrêter : powershell -ExecutionPolicy Bypass -File infra/local/stop-all.ps1"
