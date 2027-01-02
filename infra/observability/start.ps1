<#
  Démarre LabSphere en local avec les journaux nécessaires au SIEM, puis la pile
  Elasticsearch / Logstash / Kibana / Filebeat.

  Usage, depuis la racine du dépôt :
      powershell -ExecutionPolicy Bypass -File infra/observability/start.ps1

  Le journal d'accès de la passerelle est activé par variables d'environnement :
  aucun code applicatif ni fichier application.yaml n'est modifié.
#>
param(
  [string]$Project = 'labsphere-local-uca',
  [switch]$AppOnly
)

$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$access = Join-Path $repo '.labsphere-local\logs\access'
New-Item -ItemType Directory -Force $access | Out-Null

# Une ligne JSON par requête. Ni en-tête Authorization, ni cookie, ni corps.
$env:SERVER_TOMCAT_ACCESSLOG_ENABLED = 'true'
$env:SERVER_TOMCAT_ACCESSLOG_DIRECTORY = $access
$env:SERVER_TOMCAT_ACCESSLOG_BUFFERED = 'false'
$env:SERVER_TOMCAT_ACCESSLOG_PREFIX = '${spring.application.name}'
$env:SERVER_TOMCAT_ACCESSLOG_MAX_DAYS = '14'
$env:SERVER_TOMCAT_ACCESSLOG_PATTERN = '{"time":"%{yyyy-MM-dd''T''HH:mm:ss.SSSXXX}t","ip":"%a","method":"%m","path":"%U","query":"%q","status":"%s","bytes":"%B","micros":"%D","agent":"%{User-Agent}i"}'

$gateway = Get-NetTCPConnection -LocalPort 8080 -State Listen -ErrorAction SilentlyContinue
if ($gateway) {
  Write-Warning 'La passerelle tourne déjà. Sans journal d''accès, lancez stop-all.ps1 puis relancez ce script.'
}

# -Java : Filebeat lit des fichiers. En conteneurs, les services n'en écrivent pas.
& (Join-Path $repo 'infra\local\start-all.ps1') -Project $Project -Java

if (-not $AppOnly) {
  Set-Location $repo
  py -3 infra/observability/siem.py --project $Project up
  if ($LASTEXITCODE -ne 0) { throw 'La pile SIEM n''a pas démarré (voir le message ci-dessus).' }
}
