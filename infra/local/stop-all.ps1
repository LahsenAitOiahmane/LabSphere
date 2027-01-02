<#
  Arrête toute l'application LabSphere sur ce PC. Les données sont conservées.

  Usage, depuis la racine du dépôt :
      powershell -ExecutionPolicy Bypass -File infra/local/stop-all.ps1
#>
param([string]$Project = 'labsphere-local-uca')

$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
Set-Location $repo

function Stop-Port($port, $label) {
  $conns = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
  foreach ($c in $conns) {
    $p = Get-Process -Id $c.OwningProcess -ErrorAction SilentlyContinue
    # N'arrête que les programmes de LabSphere (Java / Node), jamais autre chose.
    $processInfo = if ($p) { Get-CimInstance Win32_Process -Filter "ProcessId=$($p.Id)" -ErrorAction SilentlyContinue }
    $owned = $processInfo -and $processInfo.CommandLine -and $processInfo.CommandLine.IndexOf($repo, [StringComparison]::OrdinalIgnoreCase) -ge 0
    if ($p -and $owned -and $p.ProcessName -in 'java', 'node', 'python') {
      Stop-Process -Id $p.Id -Force
      Write-Host "    $label (port $port) : arrêté" -ForegroundColor Green
    } elseif ($p) {
      Write-Host "    port $port utilisé par '$($p.ProcessName)' : laissé tel quel" -ForegroundColor Yellow
    }
  }
}

cmd /c 'docker info >nul 2>&1'
$dockerUp = $LASTEXITCODE -eq 0
# Les microservices d'abord : ils utilisent le réseau des dépendances.
if ($dockerUp) {
  Write-Host '==> Conteneurs des microservices'
  py -3 infra/local/apps.py --project $Project down
}

Write-Host '==> Site, e-mails de test et services Java lancés sans conteneur'
Stop-Port 5173 'site'
Stop-Port 8080 'api-gateway'
Stop-Port 8082 'equipment-service'
Stop-Port 8083 'maintenance-service'
Stop-Port 8084 'calibration-service'
Stop-Port 8085 'stock-service'
Stop-Port 8086 'document-service'
Stop-Port 8087 'notification-service'
Stop-Port 1025 'capture SMTP'
Stop-Port 8025 'inbox de test'

Write-Host '==> Conteneurs des dépendances (données conservées)'
if ($dockerUp) {
  py -3 infra/local/dev.py --project $Project down
} else {
  Write-Host '    Docker est déjà arrêté.'
}
Write-Host "`nTout est arrêté."
