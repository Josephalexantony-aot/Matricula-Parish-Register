<#
  Builds a release of CDMS Parish Info and (if Inno Setup is installed) the installer.

    .\deploy\build-release.ps1 -Version 1.0.0            # 64-bit Windows (most PCs)
    .\deploy\build-release.ps1 -Version 1.0.0 -Arch x86  # 32-bit Windows 10/11

  Output:
    publish\<arch>\                                  the program (self-contained, no .NET install needed)
    deploy\output\CDMS-Setup-<ver>-<arch>.exe  the installer to take to parishes

  Needs on the build PC: Node.js 20+, the .NET 10 SDK, and Inno Setup 6 or 7 (https://jrsoftware.org/isinfo.php) for the installer.
#>
param(
  [string] $Version = '1.9.2',
  [ValidateSet('x64', 'x86')] [string] $Arch = 'x64',
  [switch] $SkipInstaller,
  # Delete and re-download all web packages first (slow; normally not needed).
  [switch] $Clean,
  # The password the installer asks for before installing (the files inside are encrypted with it). Not given here: taken
  # from the CDMS_INSTALLER_PASSWORD environment variable, or asked for (typed twice, not shown). -NoInstallerPassword
  # builds an installer that anyone can run.
  [string] $InstallerPassword,
  [switch] $NoInstallerPassword
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
if ($Version -notmatch '^\d+\.\d+\.\d+$') { throw "Version must look like 1.2.3" }

# .NET SDK: use the one on PATH, or the per-user install.
$dotnet = (Get-Command dotnet -ErrorAction SilentlyContinue).Source
if (-not $dotnet) { $dotnet = Join-Path $env:LOCALAPPDATA 'Microsoft\dotnet\dotnet.exe' }
if (-not (Test-Path $dotnet)) { throw '.NET 10 SDK not found. Install it from https://dotnet.microsoft.com/download' }
$env:DOTNET_CLI_TELEMETRY_OPTOUT = '1'; $env:DOTNET_NOLOGO = '1'

Write-Host "== 1/3 Web app" -ForegroundColor Cyan
Push-Location (Join-Path $root 'web')
try {
  # Exact versions from package-lock.json either way; -Clean re-downloads everything.
  if ($Clean) { npm ci --no-audit --no-fund } else { npm install --no-audit --no-fund }
  if ($LASTEXITCODE) { throw 'installing web packages failed' }
  npm run build; if ($LASTEXITCODE) { throw 'web build failed' }   # type-checks, then builds into api\wwwroot
} finally { Pop-Location }

Write-Host "== 2/3 Program ($Arch, v$Version)" -ForegroundColor Cyan
$out = Join-Path $root "publish\$Arch"
if (Test-Path $out) { Remove-Item -LiteralPath $out -Recurse -Force }
& $dotnet publish (Join-Path $root 'api\Cdms.Api.csproj') -c Release -r "win-$Arch" --self-contained -p:Version=$Version -o $out
if ($LASTEXITCODE) { throw 'dotnet publish failed' }
# Never ship local data or development settings.
Get-ChildItem $out -Recurse -Include '*.db', '*.sl3', 'import-report-*.json', 'appsettings.Development.json' | Remove-Item -Force
Write-Host "Program: $out"

if ($SkipInstaller) { return }
Write-Host "== 3/3 Installer" -ForegroundColor Cyan
# Inno Setup 6 or 7, installed for all users or just this user (newest first).
$iscc = Get-ChildItem "${env:ProgramFiles(x86)}\Inno Setup *", "$env:ProgramFiles\Inno Setup *", "$env:LOCALAPPDATA\Programs\Inno Setup *" -Directory -ErrorAction SilentlyContinue |
  Sort-Object Name -Descending | ForEach-Object { Join-Path $_.FullName 'ISCC.exe' } | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $iscc) {
  Write-Warning "Inno Setup is not installed, so no installer was made. Install it (winget install JRSoftware.InnoSetup) and run this again."
  return
}
$isccArgs = @("/DAppVersion=$Version", "/DArch=$Arch")
if (-not $NoInstallerPassword) {
  if (-not $InstallerPassword) { $InstallerPassword = $env:CDMS_INSTALLER_PASSWORD }
  if (-not $InstallerPassword) {
    $plain = { param($s) [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)) }
    $a = & $plain (Read-Host 'Installer password (asked when installing CDMS)' -AsSecureString)
    $b = & $plain (Read-Host 'Type the installer password again' -AsSecureString)
    if ($a -ne $b) { throw 'The two passwords are not the same. Nothing was built into an installer.' }
    $InstallerPassword = $a
  }
  if ($InstallerPassword.Length -lt 6) { throw 'The installer password must have at least 6 characters.' }
  if ($InstallerPassword -match '"') { throw 'The installer password cannot contain a double quote (").' }
  $isccArgs += "/DInstallerPassword=$InstallerPassword"
  Write-Host 'The installer will ask for the password before installing.' -ForegroundColor Yellow
}
& $iscc @isccArgs (Join-Path $PSScriptRoot 'installer\CDMS.iss')
if ($LASTEXITCODE) { throw 'Inno Setup failed' }
Get-ChildItem (Join-Path $PSScriptRoot 'output') -Filter "CDMS-Setup-$Version-$Arch.exe" | ForEach-Object { Write-Host "Installer: $($_.FullName)" -ForegroundColor Green }
