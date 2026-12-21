<#
  Starts the DEVELOPMENT server (separate from the installed copy on port 8585).

    .\dev.ps1          # backend + built screens on http://localhost:5185
    .\dev.ps1 -Web     # also the live-reloading screens on http://localhost:5173 (for editing the web app)

  Development data: api\App_Data\matricula.db (never the installed C:\ProgramData\Matricula data).
  Each server opens in its own window; close the window (or press Ctrl+C in it) to stop it.
#>
param([switch] $Web)
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot

$dotnet = (Get-Command dotnet -ErrorAction SilentlyContinue).Source
if (-not $dotnet) { $dotnet = Join-Path $env:LOCALAPPDATA 'Microsoft\dotnet\dotnet.exe' }
if (-not (Test-Path $dotnet)) { throw '.NET 10 SDK not found.' }
$dotnetDir = Split-Path $dotnet

if (Get-NetTCPConnection -LocalPort 5185 -State Listen -ErrorAction SilentlyContinue) {
  Write-Host 'A development server is already running on http://localhost:5185' -ForegroundColor Yellow
} else {
  $api = Join-Path $root 'api'
  Start-Process powershell -WorkingDirectory $api -ArgumentList @(
    '-NoExit', '-Command',
    "`$host.UI.RawUI.WindowTitle = 'Matricula DEV backend :5185'; `$env:DOTNET_ROOT = '$dotnetDir'; `$env:DOTNET_CLI_TELEMETRY_OPTOUT = '1'; & '$dotnet' run"
  )
  Write-Host 'Backend starting:  http://localhost:5185   (also open to phones on the same Wi-Fi; development data: api\App_Data)' -ForegroundColor Green
}

if ($Web) {
  $webDir = Join-Path $root 'web'
  Start-Process powershell -WorkingDirectory $webDir -ArgumentList @(
    '-NoExit', '-Command', "`$host.UI.RawUI.WindowTitle = 'Matricula DEV web :5173'; npm run dev"
  )
  Write-Host 'Live web app:      http://localhost:5173   (reloads as you edit web\src)' -ForegroundColor Green
}
Write-Host 'Installed copy (unchanged): http://localhost:8585'
