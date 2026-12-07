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
    if ($p -and $p.ProcessName -in 'java', 'node') {
      Stop-Process -Id $p.Id -Force
      Write-Host "    $label (port $port) : arrêté" -ForegroundColor Green
    } elseif ($p) {
      Write-Host "    port $port utilisé par '$($p.ProcessName)' : laissé tel quel" -ForegroundColor Yellow
    }
  }
}

Write-Host '==> Site et services Java'
Stop-Port 5173 'site'
Stop-Port 8080 'api-gateway'
Stop-Port 8082 'equipment-service'
Stop-Port 8083 'maintenance-service'
Stop-Port 8084 'calibration-service'
Stop-Port 8085 'stock-service'

Write-Host '==> Conteneurs Docker (données conservées)'
cmd /c 'docker info >nul 2>&1'
if ($LASTEXITCODE -eq 0) {
  py -3 infra/local/dev.py --project $Project down
} else {
  Write-Host '    Docker est déjà arrêté.'
}
Write-Host "`nTout est arrêté."
