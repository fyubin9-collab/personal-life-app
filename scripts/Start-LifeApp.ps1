$ErrorActionPreference = 'Stop'

$projectDirectory = Split-Path -Parent $PSScriptRoot
$bundledRoot = Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\dependencies'
$nodeCommand = Get-Command node -ErrorAction SilentlyContinue
$nodePath = if ($nodeCommand) { $nodeCommand.Source } else { Join-Path $bundledRoot 'node\bin\node.exe' }
$pnpmCommand = Get-Command pnpm.cmd -ErrorAction SilentlyContinue
$pnpmPath = if ($pnpmCommand) { $pnpmCommand.Source } else { Join-Path $bundledRoot 'bin\fallback\pnpm.cmd' }
$appUrl = 'http://127.0.0.1:3210'

if (-not (Test-Path -LiteralPath $nodePath)) {
  throw 'Node.js was not found. The life app cannot start.'
}

function Test-LifeAppReady {
  try {
    $health = Invoke-RestMethod "$appUrl/api/health" -TimeoutSec 1
    return $health.data.status -eq 'ok'
  } catch {
    return $false
  }
}

if (-not (Test-LifeAppReady)) {
  if (-not (Test-Path -LiteralPath (Join-Path $projectDirectory 'dist-server\index.js'))) {
    if (-not (Test-Path -LiteralPath $pnpmPath)) { throw 'The app is not built and pnpm was not found.' }
    $env:PATH = "$(Split-Path -Parent $nodePath);$(Split-Path -Parent $pnpmPath);$env:PATH"
    & $pnpmPath build
    if ($LASTEXITCODE -ne 0) { throw 'The app build failed. Review the output above.' }
  }

  $logsDirectory = Join-Path $projectDirectory 'logs'
  New-Item -ItemType Directory -Path $logsDirectory -Force | Out-Null
  $env:NODE_ENV = 'production'
  $process = Start-Process -FilePath $nodePath -ArgumentList 'dist-server/index.js' -WorkingDirectory $projectDirectory -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logsDirectory 'life-app.out.log') -RedirectStandardError (Join-Path $logsDirectory 'life-app.error.log') -PassThru

  $ready = $false
  for ($attempt = 0; $attempt -lt 40; $attempt += 1) {
    if ($process.HasExited) { throw 'The life app failed to start. Review logs\life-app.error.log.' }
    if (Test-LifeAppReady) { $ready = $true; break }
    Start-Sleep -Milliseconds 250
  }
  if (-not $ready) { throw 'The life app timed out while starting. Review the logs.' }
}

Start-Process $appUrl
Write-Host "Life app opened: $appUrl"
