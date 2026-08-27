$ErrorActionPreference = 'Stop'

$projectDirectory = Split-Path -Parent $PSScriptRoot
$bundledNode = Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe'
$nodeCommand = Get-Command node -ErrorAction SilentlyContinue
$nodePath = if ($nodeCommand) { $nodeCommand.Source } else { $bundledNode }
$dataDirectory = Join-Path $projectDirectory '.test-data\production-smoke'
$outputDirectory = Join-Path $projectDirectory 'test-results\production-smoke'
$port = 33210
$baseUrl = "http://127.0.0.1:$port"
$taskTitle = "production-persistence-$([DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())"
$taskDate = '2099-12-31'

New-Item -ItemType Directory -Path $dataDirectory -Force | Out-Null
New-Item -ItemType Directory -Path $outputDirectory -Force | Out-Null
$env:NODE_ENV = 'production'
$env:PORT = [string]$port
$env:LIFE_APP_DATA_DIR = $dataDirectory

function Start-TestServer {
  $process = Start-Process -FilePath $nodePath -ArgumentList 'dist-server/index.js' -WorkingDirectory $projectDirectory -WindowStyle Hidden -RedirectStandardOutput (Join-Path $outputDirectory 'server.out.log') -RedirectStandardError (Join-Path $outputDirectory 'server.error.log') -PassThru
  for ($attempt = 0; $attempt -lt 40; $attempt += 1) {
    if ($process.HasExited) { throw '生产服务提前退出。' }
    try {
      $health = Invoke-RestMethod "$baseUrl/api/health" -TimeoutSec 1
      if ($health.data.status -eq 'ok') { return $process }
    } catch { }
    Start-Sleep -Milliseconds 250
  }
  Stop-Process -Id $process.Id -ErrorAction SilentlyContinue
  throw '生产服务启动超时。'
}

function Stop-TestServer($process) {
  if ($process -and -not $process.HasExited) {
    Stop-Process -Id $process.Id
    Wait-Process -Id $process.Id -ErrorAction SilentlyContinue
  }
}

$server = $null
try {
  $server = Start-TestServer
  $root = Invoke-WebRequest $baseUrl
  if ($root.StatusCode -ne 200 -or $root.Content -notmatch '<div id="root">') { throw '生产首页未正确返回。' }
  $payload = @{ title = $taskTitle; taskDate = $taskDate; priority = 'medium' } | ConvertTo-Json
  $created = Invoke-RestMethod "$baseUrl/api/tasks" -Method Post -ContentType 'application/json' -Body $payload
  $taskId = $created.data.id
  Stop-TestServer $server
  $server = Start-TestServer
  $tasks = Invoke-RestMethod "$baseUrl/api/tasks?date=$taskDate"
  if ($taskId -notin $tasks.data.id) { throw '生产服务重启后没有读到此前写入的数据。' }
  Write-Host 'Production smoke passed: SPA route, API health and restart persistence verified.'
} finally {
  Stop-TestServer $server
}
