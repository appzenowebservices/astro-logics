# Keep the local MT5 bridge and its reverse SSH tunnel alive.
#
# The bridge can only run where MetaTrader 5 runs (Windows). Production reaches
# it through an SSH reverse tunnel into the VPS, so this supervisor has to run
# on the Windows host whenever market data should be live.
#
# Usage:
#   powershell -ExecutionPolicy Bypass -File trading\bridge\remote-access.ps1
#
# Optional: register it to start at logon with
#   schtasks /Create /TN "Kaalvanta MT5 bridge" /SC ONLOGON /RL LIMITED ^
#     /TR "powershell -WindowStyle Hidden -ExecutionPolicy Bypass -File D:\Dev\Kaalvanta\trading\bridge\remote-access.ps1"

param(
  [string]$SshTarget = "devops@95.135.166.152",
  [int]$BridgePort = 8000,
  [int]$RestartSeconds = 10
)

$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$python = Join-Path $repoRoot "trading\bridge\env\Scripts\python.exe"
$logDir = Join-Path $env:LOCALAPPDATA "kaalvanta"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$logFile = Join-Path $logDir "mt5-remote-access.log"

function Write-Log([string]$Message) {
  $line = "{0:yyyy-MM-dd HH:mm:ss} {1}" -f (Get-Date), $Message
  Write-Host $line
  Add-Content -Path $logFile -Value $line
}

function Test-Port([string]$HostName, [int]$Port) {
  try {
    $client = [System.Net.Sockets.TcpClient]::new()
    $task = $client.ConnectAsync($HostName, $Port)
    if ($task.Wait(1500) -and $client.Connected) { return $true }
  } catch {
    return $false
  } finally {
    if ($client) { $client.Dispose() }
  }
  return $false
}

if (-not (Test-Path $python)) {
  throw "Bridge virtualenv not found at $python. Run: npm run bridge:install"
}

while ($true) {
  if (-not (Test-Port "127.0.0.1" $BridgePort)) {
    Write-Log "Starting MT5 bridge on 127.0.0.1:$BridgePort"
    Start-Process -FilePath $python `
      -ArgumentList "-m", "uvicorn", "bridge:app", "--host", "127.0.0.1", "--port", "$BridgePort" `
      -WorkingDirectory (Join-Path $repoRoot "trading\bridge") `
      -WindowStyle Hidden
    for ($i = 0; $i -lt 20 -and -not (Test-Port "127.0.0.1" $BridgePort); $i++) {
      Start-Sleep -Milliseconds 500
    }
    if (Test-Port "127.0.0.1" $BridgePort) {
      Write-Log "Bridge is up"
    } else {
      Write-Log "Bridge did not open port $BridgePort; retrying in $RestartSeconds s"
      Start-Sleep -Seconds $RestartSeconds
      continue
    }
  }

  Write-Log "Opening reverse tunnel $SshTarget (remote 127.0.0.1:$BridgePort)"
  & ssh -N `
    -o BatchMode=yes `
    -o ExitOnForwardFailure=yes `
    -o ServerAliveInterval=30 `
    -o ServerAliveCountMax=3 `
    -R "127.0.0.1:${BridgePort}:127.0.0.1:${BridgePort}" `
    $SshTarget
  Write-Log "Tunnel exited (code $LASTEXITCODE); reconnecting in $RestartSeconds s"
  Start-Sleep -Seconds $RestartSeconds
}
