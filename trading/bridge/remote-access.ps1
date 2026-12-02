# Keep the local MT5 bridge and its reverse SSH tunnel alive, but only while
# the super admin's switch in /admin/control (Market Engine tab) is ON.
#
# The bridge can only run where MetaTrader 5 runs (Windows). Production reaches
# it through an SSH reverse tunnel into the VPS. This supervisor polls the
# platform's desired-state route every few seconds and starts or stops both the
# bridge and the tunnel to match, so the switch can power the market feed.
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
  [string]$ControlUrl = "https://www.kaalvanta.com/api/bridge/desired-state",
  [int]$PollSeconds = 20
)

$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$python = Join-Path $repoRoot "trading\bridge\env\Scripts\python.exe"
$logDir = Join-Path $env:LOCALAPPDATA "kaalvanta"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$logFile = Join-Path $logDir "mt5-remote-access.log"

$script:tunnel = $null
$script:lastDesired = $null
$script:token = $null

function Write-Log([string]$Message) {
  $line = "{0:yyyy-MM-dd HH:mm:ss} {1}" -f (Get-Date), $Message
  Write-Host $line
  Add-Content -Path $logFile -Value $line
}

function Read-ControlToken {
  $envFile = Join-Path $repoRoot ".env"
  if (-not (Test-Path $envFile)) { return $null }
  foreach ($line in Get-Content $envFile) {
    if ($line -match '^\s*BRIDGE_CONTROL_TOKEN\s*=\s*(.+)\s*$') {
      return $Matches[1].Trim().Trim('"').Trim("'")
    }
  }
  return $null
}

function Test-Port([string]$HostName, [int]$Port) {
  $client = $null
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

function Get-DesiredState {
  $headers = @{ "cache-control" = "no-cache" }
  if ($script:token) { $headers["x-bridge-token"] = $script:token }
  try {
    $response = Invoke-WebRequest -Uri $ControlUrl -Headers $headers `
      -UseBasicParsing -TimeoutSec 12
    $payload = $response.Content | ConvertFrom-Json
    return [bool]$payload.enabled
  } catch {
    return $null
  }
}

function Get-TunnelPattern {
  return "127.0.0.1:${BridgePort}:127.0.0.1:${BridgePort}"
}

function Stop-OrphanTunnels {
  $pattern = Get-TunnelPattern
  foreach ($proc in Get-CimInstance Win32_Process -Filter "Name='ssh.exe'" -ErrorAction SilentlyContinue) {
    if ($proc.CommandLine -and $proc.CommandLine.Contains($pattern)) {
      Stop-Process -Id $proc.ProcessId -Force -ErrorAction SilentlyContinue
      Write-Log "Stopped stale tunnel process $($proc.ProcessId)"
    }
  }
}

function Stop-Bridge {
  $targets = @()
  foreach ($conn in Get-NetTCPConnection -LocalPort $BridgePort -State Listen -ErrorAction SilentlyContinue) {
    $targets += $conn.OwningProcess
  }
  foreach ($proc in Get-CimInstance Win32_Process -Filter "Name='python.exe'" -ErrorAction SilentlyContinue) {
    if ($proc.CommandLine -and $proc.CommandLine.Contains("bridge:app")) {
      $targets += $proc.ProcessId
    }
  }
  foreach ($procId in ($targets | Sort-Object -Unique)) {
    Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
  }
  if ($targets.Count -gt 0) { Write-Log "Stopped bridge process(es): $($targets -join ', ')" }
}

function Start-Bridge {
  if (Test-Port "127.0.0.1" $BridgePort) { return $true }
  Write-Log "Starting MT5 bridge on 127.0.0.1:$BridgePort"
  Start-Process -FilePath $python `
    -ArgumentList "-m", "uvicorn", "bridge:app", "--host", "127.0.0.1", "--port", "$BridgePort" `
    -WorkingDirectory (Join-Path $repoRoot "trading\bridge") `
    -WindowStyle Hidden `
    -RedirectStandardOutput (Join-Path $logDir "mt5-bridge.out.log") `
    -RedirectStandardError (Join-Path $logDir "mt5-bridge.err.log")
  for ($i = 0; $i -lt 30 -and -not (Test-Port "127.0.0.1" $BridgePort); $i++) {
    Start-Sleep -Milliseconds 500
  }
  $ready = Test-Port "127.0.0.1" $BridgePort
  if ($ready) { Write-Log "Bridge is up" } else { Write-Log "Bridge did not open port $BridgePort" }
  return $ready
}

function Start-Tunnel {
  if ($script:tunnel -and -not $script:tunnel.HasExited) { return $true }
  Stop-OrphanTunnels
  Write-Log "Opening reverse tunnel $SshTarget (remote 127.0.0.1:$BridgePort)"
  $script:tunnel = Start-Process -FilePath "ssh" -PassThru -WindowStyle Hidden -ArgumentList @(
    "-N",
    "-o", "BatchMode=yes",
    "-o", "ExitOnForwardFailure=yes",
    "-o", "ServerAliveInterval=30",
    "-o", "ServerAliveCountMax=3",
    "-R", (Get-TunnelPattern),
    $SshTarget
  )
  Start-Sleep -Seconds 3
  if ($script:tunnel.HasExited) {
    Write-Log "Tunnel exited immediately (code $($script:tunnel.ExitCode))"
    return $false
  }
  return $true
}

function Stop-Tunnel {
  if ($script:tunnel -and -not $script:tunnel.HasExited) {
    Stop-Process -Id $script:tunnel.Id -Force -ErrorAction SilentlyContinue
    Write-Log "Closed reverse tunnel"
  }
  $script:tunnel = $null
  Stop-OrphanTunnels
}

if (-not (Test-Path $python)) {
  throw "Bridge virtualenv not found at $python. Run: npm run bridge:install"
}

$script:token = Read-ControlToken
Write-Log "Supervisor started - control=$ControlUrl - poll=${PollSeconds}s"
Stop-OrphanTunnels

while ($true) {
  $next = Get-DesiredState
  if ($null -ne $next) {
    $script:lastDesired = $next
  } elseif ($null -eq $script:lastDesired) {
    # Platform unreachable and no prior instruction: adopt local reality.
    $script:lastDesired = Test-Port "127.0.0.1" $BridgePort
    Write-Log "Desired state unavailable; adopting local state=$($script:lastDesired)"
  }

  if ($script:lastDesired) {
    if (-not (Start-Bridge)) {
      Start-Sleep -Seconds $PollSeconds
      continue
    }
    if (-not (Start-Tunnel)) {
      Start-Sleep -Seconds $PollSeconds
      continue
    }
  } else {
    Stop-Tunnel
    Stop-Bridge
  }

  Start-Sleep -Seconds $PollSeconds
}

