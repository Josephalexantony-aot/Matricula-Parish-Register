<#
  Installs CDMS Parish Info on a parish PC as a Windows service (run as Administrator).
  (The installer, CDMS-Setup-x.y.z.exe, does this automatically; this script is a fallback.)

    .\install-service.ps1 -AppDir "C:\Program Files\CDMS" [-LegacyDb "C:\database\parish.sl3"] [-Port 8585] [-Lan]

  - Copies nothing: AppDir must already contain the published CDMS.exe + wwwroot.
  - Data lives in C:\ProgramData\CDMS\cdms.db (kept across updates).
  - If -LegacyDb is given and the new database is empty, imports the old system's data first.
    The old database is only read (from a snapshot copy), never changed.
  - -Lan lets other PCs in the parish office use it (opens the port in Windows Firewall).
#>
param(
  [Parameter(Mandatory)] [string] $AppDir,
  [string] $LegacyDb,
  [int] $Port = 8585,
  [switch] $Lan
)
$ErrorActionPreference = 'Stop'
$exe = Join-Path $AppDir 'CDMS.exe'
if (-not (Test-Path $exe)) { throw "CDMS.exe not found in $AppDir" }

$dataDir = Join-Path $env:ProgramData 'CDMS'
New-Item -ItemType Directory -Force $dataDir | Out-Null

if ($LegacyDb) {
  Write-Host "Importing old data from $LegacyDb ..."
  & $exe import $LegacyDb
  if ($LASTEXITCODE -ne 0) { Write-Warning "Import did not run (exit $LASTEXITCODE). If the new database already has data this is expected." }
}

$hostName = if ($Lan) { '0.0.0.0' } else { 'localhost' }
$bin = "`"$exe`" --Urls=http://${hostName}:$Port"

if (Get-Service CDMS -ErrorAction SilentlyContinue) {
  Stop-Service CDMS
  sc.exe config CDMS binPath= $bin | Out-Null
} else {
  New-Service -Name CDMS -BinaryPathName $bin -DisplayName 'CDMS Parish Info' -StartupType Automatic `
    -Description "Parish records system. Open http://localhost:$Port" | Out-Null
  sc.exe failure CDMS reset= 86400 actions= restart/5000/restart/5000/restart/30000 | Out-Null
}

if ($Lan -and -not (Get-NetFirewallRule -DisplayName 'CDMS' -ErrorAction SilentlyContinue)) {
  New-NetFirewallRule -DisplayName 'CDMS' -Direction Inbound -Protocol TCP -LocalPort $Port -Action Allow -Profile Private,Domain | Out-Null
}

Start-Service CDMS
Write-Host "CDMS Parish Info is running: http://localhost:$Port"
