; Inno Setup script for CDMS Parish Info (Diocese of Kothamangalam).
; Build with deploy\build-release.ps1 (it publishes the app first), or:
;   ISCC.exe /DAppVersion=1.9.2 /DArch=x64 deploy\installer\CDMS.iss
;
; What the installer does:
;   - installs the program to C:\Program Files\CDMS (the records live separately in C:\ProgramData\CDMS)
;   - first install only: optionally imports the old PARISH INFO database (\database\parish.sl3) - read-only, never changed
;   - runs CDMS as a Windows service that starts with Windows and restarts if it stops
;   - optionally opens port 8585 so other office computers can use it
;   - upgrades in place: stops the service, replaces the program, restarts (the database upgrades itself on start)
;   - UPGRADE FROM AN EARLIER NAME of the program (the two names used before 1.7.0, see OldName1 / OldName2): COPIES the
;     records and backups to C:\ProgramData\CDMS, switches the service, and removes the old program only after the copy
;     succeeded. The old data folder is left untouched as a backup.
;   - uninstall removes the program and service but KEEPS the records

#ifndef AppVersion
  #define AppVersion "1.9.2"
#endif
#ifndef Arch
  #define Arch "x64"
#endif
#define AppName "CDMS Parish Info"
#define AppFolder "CDMS"
#define ServiceName "CDMS"
#define ExeName "CDMS.exe"
#define DbName "cdms.db"
; Earlier internal names, newest first: their records are brought over on upgrade (never shown to the user).
#define OldName1 "Matricula"
#define OldName2 "ParishNext"
#define Port "8585"
#define PublishDir "..\..\publish\" + Arch

[Setup]
; Never change AppId: it is how Windows recognises an upgrade of the same program (from every earlier name too).
AppId={{7E3B6C9A-4F2D-4C61-9B8E-2D5A1F0C8E41}
AppName={#AppName}
AppVersion={#AppVersion}
AppVerName={#AppName} {#AppVersion}
AppPublisher=Diocese of Kothamangalam
DefaultDirName={autopf}\{#AppFolder}
UsePreviousAppDir=no
DisableDirPage=yes
DisableProgramGroupPage=yes
PrivilegesRequired=admin
MinVersion=10.0
#if Arch == "x64"
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
#endif
OutputDir=..\output
OutputBaseFilename=CDMS-Setup-{#AppVersion}-{#Arch}
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
; The CDMS logo: setup file, every installer page, the Apps list
SetupIconFile=CDMS.ico
WizardImageFile=wizard-large.bmp,wizard-large-2x.bmp
WizardSmallImageFile=wizard-small.bmp,wizard-small-2x.bmp
UninstallDisplayName={#AppName}
UninstallDisplayIcon={app}\CDMS.ico
SetupLogging=yes
CloseApplications=no
InfoAfterFile=after-install.txt
; Installer password (given when the installer is built; never stored in this file): setup asks for it on its own page
; at the start of the wizard, and the program files inside the installer are encrypted with it, so they cannot be taken
; out without it. ("Encryption=yes", not "full": full encryption cannot show the password page and only takes the password
; from the /PASSWORD= command line, which a double-clicked setup cannot give.)
#ifdef InstallerPassword
Password={#InstallerPassword}
Encryption=yes
#endif

[Tasks]
Name: "lan"; Description: "Let other computers in the parish office use it (opens port {#Port} in Windows Firewall)"; Flags: unchecked
Name: "desktopicon"; Description: "Create a desktop shortcut"

[Dirs]
Name: "{commonappdata}\{#AppFolder}"

[Files]
Source: "{#PublishDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs; Excludes: "*.pdb"
Source: "CDMS.ico"; DestDir: "{app}"; Flags: ignoreversion

[INI]
Filename: "{app}\CDMS.url"; Section: "InternetShortcut"; Key: "URL"; String: "http://localhost:{#Port}/"
Filename: "{app}\CDMS.url"; Section: "InternetShortcut"; Key: "IconFile"; String: "{app}\CDMS.ico"
Filename: "{app}\CDMS.url"; Section: "InternetShortcut"; Key: "IconIndex"; String: "0"

[InstallDelete]
; Shortcuts of earlier versions (recreated below with the CDMS logo)
Type: files; Name: "{autoprograms}\{#OldName1}.lnk"
Type: files; Name: "{autodesktop}\{#OldName1}.lnk"
Type: files; Name: "{autoprograms}\{#AppName}.lnk"
Type: files; Name: "{autodesktop}\{#AppName}.lnk"

[Icons]
Name: "{autoprograms}\{#AppName}"; Filename: "{app}\CDMS.url"; IconFilename: "{app}\CDMS.ico"
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\CDMS.url"; IconFilename: "{app}\CDMS.ico"; Tasks: desktopicon

[Run]
Filename: "http://localhost:{#Port}/"; Description: "Open {#AppName} now"; Flags: postinstall shellexec nowait skipifsilent

[UninstallRun]
Filename: "{sys}\sc.exe"; Parameters: "stop {#ServiceName}"; Flags: runhidden waituntilterminated; RunOnceId: "StopService"
Filename: "{sys}\sc.exe"; Parameters: "delete {#ServiceName}"; Flags: runhidden waituntilterminated; RunOnceId: "DeleteService"
Filename: "{sys}\netsh.exe"; Parameters: "advfirewall firewall delete rule name=""{#ServiceName}"""; Flags: runhidden waituntilterminated; RunOnceId: "DeleteFirewall"

[Code]
var
  OldDbPage: TInputFileWizardPage;
  OldAppDir: string;       { where the previous version was installed (from Windows' list of programs) }
  OldLanRule: Boolean;     { the previous install had opened the firewall for the office network }

function DataDir: string; begin Result := ExpandConstant('{commonappdata}\{#AppFolder}'); end;
function NewDb: string; begin Result := DataDir + '\{#DbName}'; end;

{ The earlier names: 1 = the newest. }
function OldName(i: Integer): string;
begin
  if i = 1 then Result := '{#OldName1}' else Result := '{#OldName2}';
end;
function OldDataDir(i: Integer): string; begin Result := ExpandConstant('{commonappdata}\') + OldName(i); end;
function OldDb(i: Integer): string; begin Result := OldDataDir(i) + '\' + Lowercase(OldName(i)) + '.db'; end;

{ The newest earlier install that has records (0 = none). }
function OldSource: Integer;
var i: Integer;
begin
  Result := 0;
  for i := 1 to 2 do
    if FileExists(OldDb(i)) then begin Result := i; Exit; end;
end;

{ A first install has no records of its own and none from an earlier version. }
function IsFirstInstall: Boolean; begin Result := (not FileExists(NewDb)) and (OldSource = 0); end;

function Run(const exe, params: string): Integer;
begin
  if not Exec(exe, params, '', SW_HIDE, ewWaitUntilTerminated, Result) then Result := -1;
end;

function ServiceExists(const name: string): Boolean;
begin
  Result := Run(ExpandConstant('{sys}\sc.exe'), 'query ' + name) = 0;
end;

function FirewallRuleExists(const name: string): Boolean;
begin
  Result := Run(ExpandConstant('{sys}\netsh.exe'), 'advfirewall firewall show rule name="' + name + '"') = 0;
end;

{ The old system keeps its data at <drive>:\database\parish.sl3 (next to <drive>:\apache2). }
function FindOldSystemDb: string;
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
  { Remember where a previous version lived, before this install overwrites the registration. }
  if not RegQueryStringValue(HKLM, 'Software\Microsoft\Windows\CurrentVersion\Uninstall\{7E3B6C9A-4F2D-4C61-9B8E-2D5A1F0C8E41}_is1',
                             'Inno Setup: App Path', OldAppDir) then
    OldAppDir := '';
  OldLanRule := FirewallRuleExists(OldName(1)) or FirewallRuleExists(OldName(2)) or FirewallRuleExists('{#ServiceName}');

  if IsFirstInstall then
  begin
    OldDbPage := CreateInputFilePage(wpSelectTasks,
      'Records from the old system',
      'Bring the records over from the old PARISH INFO program?',
      'If this computer has the old program, its database is usually at C:\database\parish.sl3. ' +
      'It is only read, never changed, and the old program keeps working.' + #13#10#13#10 +
      'Leave the box empty to start with no records (for a new parish).');
    OldDbPage.Add('Old database (parish.sl3):', 'Old PARISH INFO database|*.sl3;*.db|All files|*.*', '.sl3');
    OldDbPage.Values[0] := FindOldSystemDb;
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

{ Stop the running service(s) before files are replaced and records are copied. }
function PrepareToInstall(var NeedsRestart: Boolean): String;
var i: Integer;
begin
  Result := '';
  for i := 1 to 2 do
    if ServiceExists(OldName(i)) then Run(ExpandConstant('{sys}\sc.exe'), 'stop ' + OldName(i));
  if ServiceExists('{#ServiceName}') then Run(ExpandConstant('{sys}\sc.exe'), 'stop {#ServiceName}');
  Sleep(5000);
end;

{ "<oldname>-auto-20261224-101500.db" -> "cdms-auto-20261224-101500.db" (backups keep working under the new name). }
function NewBackupName(const name: string): string;
var p: Integer;
begin
  Result := name;
  p := Pos('-', name);
  if p > 0 then Result := 'cdms' + Copy(name, p, Length(name));
end;

{ Copies the records of an earlier install to the new location. The old folder is never modified or deleted. }
function MigrateOldData: Boolean;
var
  FindRec: TFindRec;
  src, srcDir, newBackups, ext: string;
  i: Integer;
  exts: array of string;
begin
  Result := True;
  if (OldSource = 0) or FileExists(NewDb) then Exit;   { nothing to bring over, or already done }
  src := OldDb(OldSource);
  srcDir := OldDataDir(OldSource);

  ForceDirectories(DataDir);
  if not FileCopy(src, NewDb, True) then begin DeleteFile(NewDb); Result := False; Exit; end;

  { A write-ahead log left by a stopped service belongs to the database (its name follows the database file). }
  SetArrayLength(exts, 2); exts[0] := '-wal'; exts[1] := '-shm';
  for i := 0 to 1 do
  begin
    ext := exts[i];
    if FileExists(src + ext) then
      if not FileCopy(src + ext, NewDb + ext, True) then begin DeleteFile(NewDb); DeleteFile(NewDb + exts[0]); DeleteFile(NewDb + exts[1]); Result := False; Exit; end;
  end;

  { Backups are only a convenience: copy them under the new name, but do not fail if one cannot be copied. }
  if DirExists(srcDir + '\backups') then
  begin
    newBackups := DataDir + '\backups';
    ForceDirectories(newBackups);
    if FindFirst(srcDir + '\backups\*.db', FindRec) then
    try
      repeat
        if (FindRec.Attributes and FILE_ATTRIBUTE_DIRECTORY) = 0 then
          FileCopy(srcDir + '\backups\' + FindRec.Name, newBackups + '\' + NewBackupName(FindRec.Name), True);
      until not FindNext(FindRec);
    finally
      FindClose(FindRec);
    end;
  end;
end;

procedure ImportOldSystemData;
var src, log: string; code: Integer;
begin
  if (OldDbPage = nil) or (Trim(OldDbPage.Values[0]) = '') or not IsFirstInstall then Exit;
  src := OldDbPage.Values[0];
  log := DataDir + '\import-' + GetDateTimeString('yyyymmdd-hhnnss', '-', '-') + '.log';
  WizardForm.StatusLabel.Caption := 'Importing the records from the old system (this can take a minute)...';
  code := Run(ExpandConstant('{cmd}'), '/C ""' + ExpandConstant('{app}\{#ExeName}') + '" import "' + src + '" > "' + log + '" 2>&1"');
  if code <> 0 then
    MsgBox('Importing the old records did not finish (code ' + IntToStr(code) + ').' + #13#10 +
           'The program is installed; details are in:' + #13#10 + log, mbError, MB_OK);
end;

{ True when the service is in the RUNNING state. }
function ServiceIsRunning: Boolean;
begin
  Result := Run(ExpandConstant('{cmd}'), '/C ""' + ExpandConstant('{sys}\sc.exe') + '" query {#ServiceName} | "' + ExpandConstant('{sys}\find.exe') + '" "RUNNING" >nul"') = 0;
end;

{
  Starts the service and waits for it. The first start after an install can be slow (Windows scans the freshly copied files)
  and Windows gives a service only 30 seconds to answer, so a failed start is retried: the second try is normally quick.
}
function StartServiceWithRetry: Boolean;
var attempt, waited: Integer;
begin
  Result := False;
  for attempt := 1 to 3 do
  begin
    WizardForm.StatusLabel.Caption := 'Starting CDMS (attempt ' + IntToStr(attempt) + ' of 3)...';
    Run(ExpandConstant('{sys}\sc.exe'), 'start {#ServiceName}');
    for waited := 1 to 30 do   { up to a minute for the service to come up }
    begin
      if ServiceIsRunning then begin Result := True; Exit; end;
      Sleep(2000);
    end;
  end;
end;

procedure InstallService;
var sc, host, binPath: string; lan: Boolean;
begin
  sc := ExpandConstant('{sys}\sc.exe');
  lan := WizardIsTaskSelected('lan') or OldLanRule;   { an upgraded install keeps its office-network access }
  if lan then host := '0.0.0.0' else host := 'localhost';
  binPath := '"\"' + ExpandConstant('{app}\{#ExeName}') + '\" --Urls=http://' + host + ':{#Port}"';
  if ServiceExists('{#ServiceName}') then
    Run(sc, 'config {#ServiceName} binPath= ' + binPath + ' start= auto')
  else
    Run(sc, 'create {#ServiceName} binPath= ' + binPath + ' start= auto DisplayName= "{#AppName}"');
  Run(sc, 'description {#ServiceName} "CDMS Parish Info (Diocese of Kothamangalam). Open http://localhost:{#Port} in a browser."');
  Run(sc, 'failure {#ServiceName} reset= 86400 actions= restart/5000/restart/5000/restart/30000');

  Run(ExpandConstant('{sys}\netsh.exe'), 'advfirewall firewall delete rule name="{#ServiceName}"');
  if lan then
    Run(ExpandConstant('{sys}\netsh.exe'), 'advfirewall firewall add rule name="{#ServiceName}" dir=in action=allow protocol=TCP localport={#Port} profile=private,domain');

  if not StartServiceWithRetry then
    MsgBox('The CDMS service did not start after three tries.' + #13#10#13#10 +
           'Restart the computer, or start it by hand: open PowerShell as administrator and run' + #13#10 +
           '    Start-Service CDMS' + #13#10 +
           'If it still does not start, check that nothing else uses port {#Port}. The records are safe; nothing was deleted.', mbError, MB_OK);
end;

{ Removes what an earlier version left behind. Runs only after the records were copied successfully. }
procedure RemoveOldProgram;
var i: Integer; dir: string;
begin
  for i := 1 to 2 do
  begin
    if ServiceExists(OldName(i)) then Run(ExpandConstant('{sys}\sc.exe'), 'delete ' + OldName(i));
    Run(ExpandConstant('{sys}\netsh.exe'), 'advfirewall firewall delete rule name="' + OldName(i) + '"');
    { Only a folder that really holds that old program, and never the new one. }
    dir := ExpandConstant('{autopf}\') + OldName(i);
    if FileExists(dir + '\' + OldName(i) + '.exe') and
       (CompareText(RemoveBackslashUnlessRoot(dir), RemoveBackslashUnlessRoot(ExpandConstant('{app}'))) <> 0) then
      DelTree(dir, True, True, True);
  end;
  if (OldAppDir <> '') and (CompareText(RemoveBackslashUnlessRoot(OldAppDir), RemoveBackslashUnlessRoot(ExpandConstant('{app}'))) <> 0) and
     (FileExists(OldAppDir + '\' + OldName(1) + '.exe') or FileExists(OldAppDir + '\' + OldName(2) + '.exe')) then
    DelTree(OldAppDir, True, True, True);
  DeleteFile(ExpandConstant('{autoprograms}\Parish Records.lnk'));
  DeleteFile(ExpandConstant('{autodesktop}\Parish Records.lnk'));
end;

procedure CurStepChanged(CurStep: TSetupStep);
var i: Integer;
begin
  if CurStep = ssPostInstall then
  begin
    if not MigrateOldData then
    begin
      { The records could not be copied: leave everything of the old version as it was, and run it again. }
      MsgBox('The records of the previous version could not be copied to the new location.' + #13#10 +
             'Nothing was changed: the previous version keeps running with all its records.' + #13#10#13#10 +
             'Please send the setup log (in your Temp folder, "Setup Log ... .txt") to whoever supports this system.', mbError, MB_OK);
      for i := 1 to 2 do
        if ServiceExists(OldName(i)) then Run(ExpandConstant('{sys}\sc.exe'), 'start ' + OldName(i));
      Exit;
    end;
    ImportOldSystemData;   { before the service starts, so the database is not in use }
    InstallService;
    RemoveOldProgram;
  end;
end;
