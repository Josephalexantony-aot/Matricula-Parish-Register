# Building and installing Matricula

For whoever prepares releases and installs the system in parishes.

---

## 1. Making the installer (once per release, on the build PC)

### What the build PC needs (one-time)

| Tool | Why | Get it |
|---|---|---|
| Node.js 20 or newer | builds the web screens | https://nodejs.org (LTS) |
| .NET 10 SDK | builds the program | https://dotnet.microsoft.com/download/dotnet/10.0 |
| Inno Setup 6 or 7 | turns the program into one `Setup.exe` | `winget install JRSoftware.InnoSetup` or https://jrsoftware.org/isinfo.php |

The parish PCs need **none** of these.

### Build

In PowerShell, from the `parish-next` folder:

```powershell
.\deploy\build-release.ps1 -Version 1.2.1
```

It runs three steps: web screens → self-contained program (`publish\x64\`) → installer.
Result: **`deploy\output\Matricula-Setup-1.2.1-x64.exe`** (about 40 MB). That single file is what you take to a parish.

- Raise the version for every release (`1.0.1`, `1.1.0`…). Installing a higher version over an older one is an upgrade.
- 32-bit Windows 10/11 PCs: `.\deploy\build-release.ps1 -Version 1.2.1 -Arch x86`.
- If PowerShell refuses to run the script: `powershell -ExecutionPolicy Bypass -File .\deploy\build-release.ps1 -Version 1.2.1`.
- The build never includes a database, import reports or development settings — those stay on the build PC.

---

## 2. Installing in a parish

### Before you go

- **PC:** Windows 10 or 11 (64-bit unless you built `-Arch x86`), ~500 MB free disk. **Windows 7/8 are not supported** (the old system ran there; check the parish PC first).
- **Administrator rights** on the PC (installing a service needs them).
- **Port 8585** must be free (the old system uses 8080, so both can run side by side).
- A **USB drive** with the installer, and one for taking a backup of the old data.
- Plan the switch-over for the end of a working day, with the parish secretary present to check the imported records.

### Steps

1. **Back up the old data first:** copy `C:\database\parish.sl3` (or whichever drive holds `\database`) to the USB drive.
2. Run **`Matricula-Setup-1.2.1-x64.exe`** (right-click → *Run as administrator* if asked).
3. **Old records page:** the installer finds `\database\parish.sl3` on any drive automatically. Keep it to import, browse to another copy, or clear the box for a parish starting fresh.
   The old file is only read — never changed — and the old program keeps working.
4. **Options:**
   - *Let other computers in the parish office use it* — tick if the secretary or others use other PCs on the office network. Opens port 8585 in the firewall (private/office networks only).
   - *Desktop shortcut*.
5. Finish. The browser opens **http://localhost:8585**.
6. **Create the Vicar's account** (first screen), then **Parish settings**: parish name, place, diocese, rite, vicar — printed on every certificate.
7. Check **System → Import report** and **System → Data review** with the staff (see §4).
8. Add accounts under **System → Users** — *Parish Secretary* for the office, *Trustee (view only)* for look-up only.
9. **Stop the old system** once the import is checked, so nobody keeps entering records there (Administrator PowerShell):
   ```powershell
   Stop-Service Apache2.4
   Set-Service Apache2.4 -StartupType Disabled
   ```
   Leave `\database\parish.sl3` in place as an archive. This also closes the old system's security hole (it lets anyone on the network run commands on its database).

### Other computers in the office

If the LAN option was ticked, other PCs open `http://<name-or-IP-of-the-parish-PC>:8585` in Edge or Chrome
(find the IP with `ipconfig` on the parish PC). Give the parish PC a fixed IP in the router so the address does not change.

### Sending a certificate to a phone

*Send to phone* (on the certificate page) shows a QR code; a phone on the same Wi-Fi scans it and downloads the PDF straight
from the parish PC. No internet is used. It needs:

- the **LAN option** above (otherwise the dialog says the PC is not open to other devices);
- the phone on the **same Wi-Fi** as the PC (not mobile data, and not a "guest" network that isolates devices);
- the PC's Wi-Fi set to **Private** in Windows (see below).

The link works for one download within 10 minutes; the file is held in memory only. The connection is plain HTTP, so use the parish's own Wi-Fi.

#### If the phone keeps loading and nothing downloads

The installer's firewall rule covers **Private and Domain** networks only. Windows often marks a Wi-Fi network as **Public**
(the default for a new network), and then it silently drops the phone's request, so the phone just sits there loading.
The fix is to set the PC's Wi-Fi to **Private**. Either way works; it is done once per PC.

*Method 1 — Windows settings (no commands):*

1. Open **Settings → Network & internet → Wi-Fi**.
2. Click the **name of the connected network** (the properties page opens).
3. Under *Network profile type*, choose **Private network**.
4. Scan the QR code again.

*Method 2 — PowerShell (as Administrator):*

1. Right-click the Start button → **Terminal (Admin)** or **Windows PowerShell (Admin)**.
2. Run (replace `Wi-Fi` if your adapter has another name; `Get-NetConnectionProfile` lists them):

   ```powershell
   Get-NetConnectionProfile                                              # check: NetworkCategory should read Public
   Set-NetConnectionProfile -InterfaceAlias 'Wi-Fi' -NetworkCategory Private
   Get-NetConnectionProfile                                              # check again: it should now read Private
   ```
3. Scan the QR code again.

If it still does not connect: confirm the phone is on the same Wi-Fi (not mobile data), that the router does not isolate devices
(*"client isolation"* / *"AP isolation"*), and that the LAN option was ticked when installing (`Get-NetTCPConnection -LocalPort 8585` should show `0.0.0.0`).
Only set a network to *Private* when it is the parish's own trusted Wi-Fi.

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
- Run the newer `Matricula-Setup-x.y.z.exe` on the parish PC. It stops the service, replaces the program and starts it
  again; the database is upgraded automatically and all data, settings and accounts stay. Take a backup first anyway.
- The LAN/firewall choice from the first install is remembered.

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
| Service will not start | Something else uses port 8585 (`Get-NetTCPConnection -LocalPort 8585`) |
| Other PCs cannot connect | LAN option was not ticked (re-run the installer and tick it), the network is set to *Public*, or the IP changed |
| *Send to phone* shows the QR code but the phone keeps loading | The PC's Wi-Fi is set to *Public* in Windows: set it to *Private* (two methods in *Sending a certificate to a phone*), and check the phone is on the same Wi-Fi |
| Certificates show a blank heading | *Parish settings* not filled in |
| Printed certificates start too high/low on letterhead paper | *Parish settings → Certificate printing → blank space at the top* |

---

## 5. Installing without the installer (fallback)

Copy `publish\x64\` to `C:\Program Files\Matricula`, then in Administrator PowerShell:

```powershell
.\deploy\install-service.ps1 -AppDir "C:\Program Files\Matricula" -LegacyDb "C:\database\parish.sl3" [-Lan]
```
