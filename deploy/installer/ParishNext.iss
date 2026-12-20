; Inno Setup script for ParishNext (Parish Records).
; Build with deploy\build-release.ps1 (it publishes the app first), or:
;   ISCC.exe /DAppVersion=1.0.0 /DArch=x64 deploy\installer\ParishNext.iss
;
; What the installer does:
;   • installs the program to C:\Program Files\ParishNext (data lives separately in C:\ProgramData\ParishNext)
;   • first install only: optionally imports the old PARISH INFO database (\database\parish.sl3) — read-only, never changed
;   • runs ParishNext as a Windows service ("Parish Records") that starts with Windows and restarts if it stops
;   • optionally opens port 8585 so other office computers can use it
;   • upgrades in place: stops the service, replaces the program, restarts (the database upgrades itself on start)
;   • uninstall removes the program and service but KEEPS the data folder

#ifndef AppVersion
  #define AppVersion "1.0.0"
#endif
#ifndef Arch
  #define Arch "x64"
#endif
#define AppName "Parish Records"
#define ServiceName "ParishNext"
#define Port "8585"
#define PublishDir "..\..\publish\" + Arch

[Setup]
; Never change AppId: it is how Windows recognises an upgrade of the same program.
AppId={{7E3B6C9A-4F2D-4C61-9B8E-2D5A1F0C8E41}
AppName={#AppName}
AppVersion={#AppVersion}
AppVerName={#AppName} {#AppVersion}
DefaultDirName={autopf}\ParishNext
DisableProgramGroupPage=yes
DisableDirPage=auto
PrivilegesRequired=admin
MinVersion=10.0
#if Arch == "x64"
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
#endif
OutputDir=..\output
OutputBaseFilename=ParishNext-Setup-{#AppVersion}-{#Arch}
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
UninstallDisplayName={#AppName}
SetupLogging=yes
CloseApplications=no
InfoAfterFile=after-install.txt
SetupIconFile=ParishNext.ico
UninstallDisplayIcon={app}\ParishNext.ico

[Tasks]
Name: "lan"; Description: "Let other computers in the parish office use it (opens port {#Port} in Windows Firewall)"; Flags: unchecked
Name: "desktopicon"; Description: "Create a desktop shortcut"

[Dirs]
Name: "{commonappdata}\ParishNext"

[Files]
Source: "{#PublishDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs; Excludes: "*.pdb"
Source: "ParishNext.ico"; DestDir: "{app}"; Flags: ignoreversion

[INI]
Filename: "{app}\Parish Records.url"; Section: "InternetShortcut"; Key: "URL"; String: "http://localhost:{#Port}/"
Filename: "{app}\Parish Records.url"; Section: "InternetShortcut"; Key: "IconFile"; String: "{app}\ParishNext.ico"
Filename: "{app}\Parish Records.url"; Section: "InternetShortcut"; Key: "IconIndex"; String: "0"

[Icons]
Name: "{autoprograms}\{#AppName}"; Filename: "{app}\Parish Records.url"; IconFilename: "{app}\ParishNext.ico"
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\Parish Records.url"; IconFilename: "{app}\ParishNext.ico"; Tasks: desktopicon

[Run]
Filename: "http://localhost:{#Port}/"; Description: "Open Parish Records now"; Flags: postinstall shellexec nowait skipifsilent

[UninstallRun]
Filename: "{sys}\sc.exe"; Parameters: "stop {#ServiceName}"; Flags: runhidden waituntilterminated; RunOnceId: "StopService"
Filename: "{sys}\sc.exe"; Parameters: "delete {#ServiceName}"; Flags: runhidden waituntilterminated; RunOnceId: "DeleteService"
Filename: "{sys}\netsh.exe"; Parameters: "advfirewall firewall delete rule name=""{#ServiceName}"""; Flags: runhidden waituntilterminated; RunOnceId: "DeleteFirewall"

[Code]
var
  OldDbPage: TInputFileWizardPage;

function DataDir: string; begin Result := ExpandConstant('{commonappdata}\ParishNext'); end;
function NewDb: string; begin Result := DataDir + '\parishnext.db'; end;
function IsFirstInstall: Boolean; begin Result := not FileExists(NewDb); end;

{ The old system keeps its data at <drive>:\database\parish.sl3 (next to <drive>:\apache2). }
function FindOldDb: string;
var d: Integer; p: string;
begin
  Result := '';
  for d := Ord('C') to Ord('Z') do
  begin
    p := Chr(d) + ':\database\parish.sl3';
    if FileExists(p) then begin Result := p; Exit; end;
  end;
end;

procedure InitializeWizard;
begin
  if IsFirstInstall then
  begin
    OldDbPage := CreateInputFilePage(wpSelectTasks,
      'Records from the old system',
      'Bring the records over from the old PARISH INFO program?',
      'If this computer has the old program, its database is usually at C:\database\parish.sl3. ' +
      'It is only read, never changed, and the old program keeps working.' + #13#10#13#10 +
      'Leave the box empty to start with no records (for a new parish).');
    OldDbPage.Add('Old database (parish.sl3):', 'Old PARISH INFO database|*.sl3;*.db|All files|*.*', '.sl3');
    OldDbPage.Values[0] := FindOldDb;
  end;
end;

function NextButtonClick(CurPageID: Integer): Boolean;
begin
  Result := True;
  if (OldDbPage <> nil) and (CurPageID = OldDbPage.ID) and (Trim(OldDbPage.Values[0]) <> '') and not FileExists(OldDbPage.Values[0]) then
  begin
    MsgBox('That file does not exist. Choose the old parish.sl3 file, or leave the box empty.', mbError, MB_OK);
    Result := False;
  end;
end;

function Run(const exe, params: string): Integer;
begin
  if not Exec(exe, params, '', SW_HIDE, ewWaitUntilTerminated, Result) then Result := -1;
end;

function ServiceExists: Boolean;
begin
  Result := Run(ExpandConstant('{sys}\sc.exe'), 'query {#ServiceName}') = 0;
end;

{ Stop the running service before files are replaced (upgrades). }
function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
  Result := '';
  if ServiceExists then
  begin
    Run(ExpandConstant('{sys}\sc.exe'), 'stop {#ServiceName}');
    Sleep(4000);
  end;
end;

procedure ImportOldData;
var src, log: string; code: Integer;
begin
  if (OldDbPage = nil) or (Trim(OldDbPage.Values[0]) = '') or not IsFirstInstall then Exit;
  src := OldDbPage.Values[0];
  log := DataDir + '\import-' + GetDateTimeString('yyyymmdd-hhnnss', '-', '-') + '.log';
  WizardForm.StatusLabel.Caption := 'Importing the records from the old system (this can take a minute)…';
  code := Run(ExpandConstant('{cmd}'), '/C ""' + ExpandConstant('{app}\ParishNext.exe') + '" import "' + src + '" > "' + log + '" 2>&1"');
  if code <> 0 then
    MsgBox('Importing the old records did not finish (code ' + IntToStr(code) + ').' + #13#10 +
           'The program is installed; details are in:' + #13#10 + log, mbError, MB_OK);
end;

procedure InstallService;
var sc, host, binPath: string;
begin
  sc := ExpandConstant('{sys}\sc.exe');
  if WizardIsTaskSelected('lan') then host := '0.0.0.0' else host := 'localhost';
  binPath := '"\"' + ExpandConstant('{app}\ParishNext.exe') + '\" --Urls=http://' + host + ':{#Port}"';
  if ServiceExists then
    Run(sc, 'config {#ServiceName} binPath= ' + binPath + ' start= auto')
  else
    Run(sc, 'create {#ServiceName} binPath= ' + binPath + ' start= auto DisplayName= "Parish Records (ParishNext)"');
  Run(sc, 'description {#ServiceName} "Parish records system. Open http://localhost:{#Port} in a browser."');
  Run(sc, 'failure {#ServiceName} reset= 86400 actions= restart/5000/restart/5000/restart/30000');

  Run(ExpandConstant('{sys}\netsh.exe'), 'advfirewall firewall delete rule name="{#ServiceName}"');
  if WizardIsTaskSelected('lan') then
    Run(ExpandConstant('{sys}\netsh.exe'), 'advfirewall firewall add rule name="{#ServiceName}" dir=in action=allow protocol=TCP localport={#Port} profile=private,domain');

  if Run(sc, 'start {#ServiceName}') <> 0 then
    MsgBox('The Parish Records service did not start. Check that nothing else uses port {#Port}, then restart the computer.', mbError, MB_OK);
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssPostInstall then
  begin
    ImportOldData;   { before the service starts, so the database is not in use }
    InstallService;
  end;
end;
