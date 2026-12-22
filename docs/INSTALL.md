# Building and releasing Matricula

For whoever **prepares releases** (the build PC). The step-by-step guide for installing in a parish is a separate document:
**[PARISH-INSTALLATION-GUIDE.md](PARISH-INSTALLATION-GUIDE.md)**. This file covers building the installer, where data lives, upgrade
behaviour, security notes and the fallback install.

---

## 1. Making the installer (once per release, on the build PC)

### What the build PC needs (one-time)

| Tool | Why | Get it |
|---|---|---|
| Node.js 20 or newer | builds the web screens | https://nodejs.org (LTS) |
| .NET 10 SDK | builds the program | https://dotnet.microsoft.com/download/dotnet/10.0 |
| Inno Setup 6 or 7 | turns the program into one `Setup.exe` | `winget install JRSoftware.InnoSetup` or https://jrsoftware.org/isinfo.php |

The parish PCs need **none** of these.

### A release, step by step

1. **Bump the version** in three places (keep them equal): `<Version>` in `api/Matricula.Api.csproj`, `AppVersion` in
   `deploy/installer/Matricula.iss`, and the default `-Version` in `deploy/build-release.ps1`.
2. **Update [../CHANGELOG.md](../CHANGELOG.md):** move the *Unreleased* lines under a new version heading with the date.
3. **Build**, in PowerShell from the `parish-next` folder:

   ```powershell
   .\deploy\build-release.ps1 -Version 1.4.2
   ```

   It runs three steps: web screens → self-contained, precompiled program (`publish\x64\`) → installer.
   Result: **`deploy\output\Matricula-Setup-1.4.2-x64.exe`** (about 45 MB). That single file is what you take to a parish.
4. **Open a pull request** with the version bump and changelog, and merge it, so GitHub matches the installer.

Notes:

- Raise the version for every release (`1.4.3`, `1.5.0`…). Installing a higher version over an older one is an upgrade.
- 32-bit Windows 10/11 PCs: `.\deploy\build-release.ps1 -Version 1.4.2 -Arch x86`.
- If PowerShell refuses to run the script: `powershell -ExecutionPolicy Bypass -File .\deploy\build-release.ps1 -Version 1.4.2`.
- The program is published **ReadyToRun** (precompiled), which makes it start much faster (this matters for the first start after an
  install, when Windows allows a service only 30 seconds to connect). The first build downloads the precompiler and takes several minutes.
- `npm install` is used (not `npm ci`) so a build does not reinstall every package; add `-Clean` for a full reinstall.
- **If the last step fails** with *"EndUpdateResource failed … excluding the Output folder from your antivirus"*, antivirus is scanning
  the output at that moment. The program is already built; run only the installer step again (it normally works the second time):

  ```powershell
  & "$env:LOCALAPPDATA\Programs\Inno Setup 7\ISCC.exe" /DAppVersion=1.4.2 /DArch=x64 deploy\installer\Matricula.iss
  ```

  To stop it happening, exclude the `deploy\output` folder from the antivirus.
- The build never includes a database, import reports or development settings: those stay on the build PC.

---

## 2. Installing in a parish

See **[PARISH-INSTALLATION-GUIDE.md](PARISH-INSTALLATION-GUIDE.md)**: what to bring, the installer's pages and options, creating the
Vicar's account, checking the imported records, printing a test certificate, the first backup, other office PCs, *Send to phone*
(including the Wi-Fi *Private* setting), stopping the old system, a printable checklist, and troubleshooting.

In short: back up the old `parish.sl3`, run `Matricula-Setup-x.y.z-x64.exe` as administrator, keep *Let other computers in the parish
office use it* ticked if other PCs or phones will connect, create the Vicar's account, fill in *Parish Settings*, check the import, and take
a backup to a USB drive.

---

## 3. Where everything lives

| What | Where |
|---|---|
| Program | `C:\Program Files\Matricula\` |
| **All records** (one database file) | `C:\ProgramData\Matricula\matricula.db` |
| Automatic daily backups (last 30 kept) | `C:\ProgramData\Matricula\backups\` |
| Import log / report | `C:\ProgramData\Matricula\import-*.log`, and *System → Import report* |
| Windows service | **Matricula (parish records)** — starts with Windows, restarts itself if it stops |
| Shortcut | Start menu → *Matricula* (opens http://localhost:8585) |
| Old system (untouched) | `C:\apache2\`, `C:\database\parish.sl3` |

---

## 4. Things to know

**Data and backups**
- The PC holds the only copy of the parish's records. Automatic backups protect against mistakes, **not** against a dead
  disk or theft — **copy a backup to a USB drive at least weekly** (*System → Backups → Download*), and keep it outside the office.
- Restoring a backup (*System → Backups*) first saves the current data, so a restore can itself be undone.
- Photos and scans are stored inside the database, so they are in every backup; scan at ~150–200 dpi to keep it small.

**The import**
- It runs once, on first install, and refuses to run into a database that already has records (so it can never duplicate).
- Expect a list of records to review — the old system had no checks (e.g. members whose family was deleted, duplicate
  register entries, impossible dates). Nothing was dropped; *Import report* and *Data review* list what needs a decision.
- To redo an import (e.g. staff kept using the old system for a few days): uninstall, delete
  `C:\ProgramData\Matricula\matricula.db` **only if nobody has entered anything new yet**, and install again.

**Upgrades**
- Run the newer `Matricula-Setup-x.y.z.exe` on the parish PC; **do not uninstall first**. It stops the service, replaces the program and
  starts it again; the database is upgraded automatically and all data, settings and accounts stay. Take a backup first anyway.
- **Keep the *office network* option ticked** on the options page if it was ticked before. Windows normally pre-ticks the previous choice;
  if it is cleared, the installer closes the service to other devices and removes its firewall rule. (Only an upgrade from the old
  *ParishNext* keeps the setting automatically.)
- The installer waits for the service and **retries starting it up to three times**. The first start after an install can be slow
  while Windows scans the new files, and Windows gives a service only 30 seconds to connect. If it still does not start, run
  `Start-Service Matricula` as administrator; no data is lost.

**Upgrading a computer that has "ParishNext" (versions before 1.1.0, when the program was renamed Matricula)**
- Run the Matricula setup as usual. It finds the old installation and **copies** the records, accounts, settings and
  backups from `C:\ProgramData\ParishNext` to `C:\ProgramData\Matricula`, switches the Windows service to the new name,
  keeps the office-network access if it had it, and then removes the old program folder, shortcuts and service.
- The old data folder `C:\ProgramData\ParishNext` is **never touched** — it stays as a backup. Delete it by hand after a
  week of normal use.
- If the records cannot be copied, the installer stops and the old version keeps running exactly as before.
- Everyone is signed out once (the sign-in cookie has a new name). Sign in as usual.
- Before upgrading, copy the folder `C:\ProgramData\ParishNext` to a USB drive anyway.

**Uninstalling**
- *Settings → Apps → Matricula → Uninstall* removes the program, the service and the firewall rule.
  The data folder `C:\ProgramData\Matricula` is **kept**; delete it by hand only if the records are really no longer needed.

**Security**
- Passwords are stored only as one-way hashes; nobody (including you) can read them. If the vicar forgets the only full-access
  password, there is no reset by e-mail — always create **two** Vicar-level accounts (e.g. vicar and a trusted deputy).
- Sign-ins over the office network are plain HTTP (not encrypted). Fine on a private office network; **do not** expose port
  8585 to the internet or to a public Wi-Fi.
- Windows SmartScreen may warn that the installer is from an "unknown publisher" because it is not code-signed. Choose
  *More info → Run anyway*, or buy a code-signing certificate to remove the warning for all parishes.

**Troubleshooting**
| Problem | Check |
|---|---|
| Browser says the site can't be reached | *Services* → **Matricula (parish records)** is *Running*; start it, or restart the PC |
| Service will not start | Restart the PC, then `Start-Service Matricula` (administrator PowerShell). If it still fails, something else may use port 8585 (`Get-NetTCPConnection -LocalPort 8585`) |
| Other PCs cannot connect | LAN option was not ticked (re-run the installer and tick it), the network is set to *Public*, or the IP changed |
| *Send to phone* shows the QR code but the phone keeps loading | The PC's Wi-Fi is set to *Public* in Windows: set it to *Private* (two methods in the [Parish Installation Guide](PARISH-INSTALLATION-GUIDE.md#212-sending-a-certificate-to-a-phone-optional)), and check the phone is on the same Wi-Fi |
| Certificates show a blank heading | *Parish settings* not filled in |
| Printed certificates start too high/low on letterhead paper | *Parish settings → Certificate printing → blank space at the top* |

---

## 5. Installing without the installer (fallback)

Copy `publish\x64\` to `C:\Program Files\Matricula`, then in Administrator PowerShell:

```powershell
.\deploy\install-service.ps1 -AppDir "C:\Program Files\Matricula" -LegacyDb "C:\database\parish.sl3" [-Lan]
```
