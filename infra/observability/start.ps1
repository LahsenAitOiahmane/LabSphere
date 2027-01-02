<#
  Démarre LabSphere en local avec les journaux nécessaires au SIEM, puis la pile
  Elasticsearch / Logstash / Kibana / Filebeat.

  Usage, depuis la racine du dépôt :
      powershell -ExecutionPolicy Bypass -File infra/observability/start.ps1

  Les microservices tournent en conteneurs et écrivent en plus leurs journaux dans
  .labsphere-local/logs/services : aucun code ni fichier application.yaml n'est modifié.
#>
param(
  [string]$Project = 'labsphere-local-uca',
  [switch]$AppOnly
)

$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
& (Join-Path $repo 'infra\local\start-all.ps1') -Project $Project -SiemLogs

if (-not $AppOnly) {
  Set-Location $repo
  py -3 infra/observability/siem.py --project $Project up
  if ($LASTEXITCODE -ne 0) { throw 'La pile SIEM n''a pas démarré (voir le message ci-dessus).' }
}
