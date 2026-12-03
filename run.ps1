param([ValidateSet('start','stop','test')][string]$Action = 'start')
$ErrorActionPreference = 'Stop'
$projectRoot = $PSScriptRoot
$workDirectory = Join-Path $projectRoot '.work'
New-Item -ItemType Directory -Force -Path $workDirectory | Out-Null
$statePath = Join-Path $workDirectory 'dev-processes.json'

if ($Action -eq 'stop') {
    if (Test-Path -LiteralPath $statePath) {
        $state = Get-Content -LiteralPath $statePath -Raw | ConvertFrom-Json
        foreach ($processId in @($state.backend, $state.frontend)) {
            $ownedProcess = Get-CimInstance Win32_Process -Filter "ProcessId=$processId" -ErrorAction SilentlyContinue
            if ($ownedProcess -and $ownedProcess.CommandLine -and $ownedProcess.CommandLine.Contains($projectRoot)) {
                Stop-Process -Id $processId -ErrorAction SilentlyContinue
            }
        }
        Remove-Item -LiteralPath $statePath
    }
    Write-Host 'Servicios de Continua detenidos.'
    exit 0
}

foreach ($commandName in @('node','npm.cmd','java','mvn.cmd')) {
    if (-not (Get-Command $commandName -ErrorAction SilentlyContinue)) { throw "Falta $commandName. Consulta README.md para instalar los requisitos." }
}
if ($Action -eq 'start') {
    foreach ($port in @(8080,5173)) {
        if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) { throw "El puerto $port esta ocupado. Deten el proceso existente antes de iniciar otra instancia." }
    }
}
$mavenCache = Join-Path $workDirectory 'm2'
$npmCache = Join-Path $workDirectory 'npm-cache'
Push-Location (Join-Path $projectRoot 'frontend')
try {
    if (-not (Test-Path -LiteralPath 'node_modules')) {
        & npm.cmd ci --cache $npmCache --no-audit --no-fund
        if ($LASTEXITCODE -ne 0) { throw 'No se pudieron instalar las dependencias de React.' }
    }
    & npm.cmd run build
    if ($LASTEXITCODE -ne 0) { throw 'La compilacion de React fallo.' }
} finally { Pop-Location }
Push-Location (Join-Path $projectRoot 'backend')
try {
    & mvn.cmd -B -ntp "-Dmaven.repo.local=$mavenCache" verify
    if ($LASTEXITCODE -ne 0) { throw 'La compilacion o las pruebas de Java fallaron.' }
} finally { Pop-Location }
if ($Action -eq 'test') { Write-Host 'Compilacion y pruebas completadas.'; exit 0 }

$jarPath = Join-Path $projectRoot 'backend\target\continua-api-1.0.0.jar'
$vitePath = Join-Path $projectRoot 'frontend\node_modules\vite\bin\vite.js'
$backendProcess = Start-Process -FilePath (Get-Command java).Source -ArgumentList @('-jar', ('"' + $jarPath + '"')) -WorkingDirectory (Join-Path $projectRoot 'backend') -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $workDirectory 'backend.log') -RedirectStandardError (Join-Path $workDirectory 'backend-error.log')
$frontendProcess = Start-Process -FilePath (Get-Command node).Source -ArgumentList @(('"' + $vitePath + '"'),'--host','127.0.0.1','--port','5173','--strictPort') -WorkingDirectory (Join-Path $projectRoot 'frontend') -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $workDirectory 'frontend.log') -RedirectStandardError (Join-Path $workDirectory 'frontend-error.log')
@{ backend=$backendProcess.Id; frontend=$frontendProcess.Id } | ConvertTo-Json | Set-Content -LiteralPath $statePath
Write-Host 'Continua se esta iniciando: http://127.0.0.1:5173'
Write-Host 'Los registros de inicio estan en .work. Para detener: .\run.ps1 stop'
