# CDMS — Parish Info

**CDMS** (Centralized Data Management System, Diocese of Kothamangalam), **Parish Info**: the new generation of the parish records program. It replaces the earlier CDMS Parish Info (Apache + compiled C CGI programs) and is installed **separately in each parish**.
It is a web application that runs on the parish PC as a Windows service; staff use it in a browser, and other office PCs (and phones)
can connect over the local network. No internet and no central server are needed. The records stay on the parish's own PC.

**Current version: 1.9.1** — see [CHANGELOG.md](CHANGELOG.md) for what changed in each version.

## Documents

| Document | For | What it covers |
|---|---|---|
| **[docs/PARISH-INSTALLATION-GUIDE.md](docs/PARISH-INSTALLATION-GUIDE.md)** | Whoever installs in a parish | Step-by-step install, importing the old records, upgrading, printable checklist, what to leave with the parish, troubleshooting |
| [docs/INSTALL.md](docs/INSTALL.md) | Whoever builds releases | Building the installer, where data lives, upgrades, security notes |
| [docs/tech.md](docs/tech.md) | Developers | Every technology and version used |
| [docs/decisions.md](docs/decisions.md) | Developers, parish staff | Design decisions (and why), and questions still open |
| [docs/build/](docs/build/) | Developers | Notes on how each part is built |
| [docs/legacy/](docs/legacy/) | Developers | Specification of the old system, reconstructed from its screens and programs |
| [CHANGELOG.md](CHANGELOG.md) | Everyone | What changed in each version |

## What it does

- **People:** wards, families, members (with a **family tree** for each family), religious members.
- **Registers (eight):** Baptism, Holy Communion, Confirmation, Betrothal, Marriage, Death, Family Tomb, Transfer. A new entry fills in the member's empty dates (never overwrites).
- **Certificates:** 18 types. **Issue Certificate** page to pick any certificate, find the person or family and issue it; A4 printing; **Save PDF**, **Share** and **Send to phone** (QR code; a phone on the same Wi-Fi downloads the PDF from the PC); certificate log with CSV download.
- **Reports:** families, members and register counts for all time or a date range; charts (sacraments by year, members by age, gender); printable family lists by ward with user-chosen columns.
- **Calendar and dashboard:** birthdays, anniversaries, death anniversaries and parish events.
- **Parish life:** institutions, informations, activities, administration and accounts (receipts and payment vouchers by financial year), about 58 modules in all.
- **System:** opens straight on the dashboard (no sign-in); Backups and Data clean-up protected by an administrator password; **Download Backup** in the top bar; activity log, daily automatic backups with restore, photos and documents on records, data review for duplicates, **data clean-up** (finds and safely removes entries that are copies of each other; the old system could save one entry hundreds of times), import of the old `parish.sl3` with a review report.

## Stack

| Part | Technology |
|---|---|
| Backend | ASP.NET Core (.NET 10 LTS), minimal APIs, runs as a Windows service |
| Database | SQLite via EF Core; schema upgrades via EF Core migrations, applied automatically at start |
| Frontend | React 19 + TypeScript + MUI, built into the backend's `wwwroot` (one program to install) |
| Certificates | HTML print templates printed by the browser (renders Malayalam correctly); PDF on demand |
| Packaging | One self-contained, precompiled `CDMS.exe` (no .NET install needed on the parish PC) and an Inno Setup installer |

Details and versions: [docs/tech.md](docs/tech.md).

## Layout

```
parish-next/
├── api/                      ASP.NET Core backend
│   ├── Program.cs            host, Windows service, hosted services, the `import` command
│   ├── Data/                 entities, DbContext, Migrations/
│   ├── Modules/              the module engine (one definition per register/list) and its Catalog*.cs
│   ├── Endpoints/            REST API (/api/...), phone download (/d/{token})
│   ├── Services/             backups, database migration at start, Send-to-phone store
│   ├── Certificates/         the 18 certificate types
│   ├── Import/               LegacyImporter: old parish.sl3 → new schema, with a report
│   └── App_Data/             dev database + import reports (git-ignored, never published)
├── web/                      React frontend (Vite)
│   └── src/
│       ├── pages/            Dashboard, Families, FamilyTree, Registers, Reports, IssueCertificate, Certificates, …
│       ├── certificates/     the printed layouts, and PDF creation
│       ├── components/       shared pieces (charts, deleting, attachments, Send to phone, …)
│       ├── appearance.tsx    colour themes, grayscale, church-season look
│       └── liturgy.ts        church calendar (Easter, Advent, seasons)
├── deploy/
│   ├── build-release.ps1     web → program → installer, in one command
│   ├── installer/            Inno Setup script, icon, after-install notes
│   └── install-service.ps1   manual install without the installer (fallback)
├── docs/                     guides, decisions, build notes, legacy specification
├── CHANGELOG.md
└── dev.ps1                   starts the development server
```

## Develop

Requires the .NET 10 SDK and Node 20+. The development copy is completely separate from an installed copy:

| | Installed | Development |
|---|---|---|
| Address | http://localhost:8585 | http://localhost:5185 (live web app: 5173) |
| Data | `C:\ProgramData\CDMS\cdms.db` | `api\App_Data\matricula.db` |

```powershell
.\dev.ps1          # backend + built screens on http://localhost:5185
.\dev.ps1 -Web     # also the live-reloading web app on http://localhost:5173 (edit web\src)
```

The development server listens on the office network too, so a real phone can be used on `http://<this PC's IP>:5185`
(useful for trying *Send to phone*).

One-time, to fill the development database from the old system (only into an empty database):

```powershell
cd api
$env:DOTNET_ENVIRONMENT = "Development"
dotnet run --no-launch-profile -- import C:\CDMS\database\parish.sl3
```

After changing web screens, `cd web; npm run build` updates what the backend serves on 5185.
After adding or changing entity fields: `dotnet ef migrations add <Name> -o Data/Migrations` in `api`
(installed copies apply migrations automatically on start).

## Working on it

- Work on a branch and open a **pull request** to `main`; never commit data (`*.db`, `App_Data/`, import reports are git-ignored).
- **Keep [CHANGELOG.md](CHANGELOG.md) up to date:** add each change under *Unreleased*, and give it a version heading when the installer is built.
- A release is: bump the version (`api/Cdms.Api.csproj`, `deploy/installer/CDMS.iss`, `deploy/build-release.ps1`), update the changelog, then build.

## Build a release and install in a parish

```powershell
.\deploy\build-release.ps1 -Version 1.9.2   # → deploy\output\CDMS-Setup-1.9.2-x64.exe
```

The installer is **password protected**: the build asks for the password (typed twice, not shown), or takes it from
`-InstallerPassword "…"` or the `CDMS_INSTALLER_PASSWORD` environment variable. Setup asks for it before installing, and the
files inside the installer are encrypted with it. The password is never saved in the project. To change it, build the
installer again with the new password (installers built earlier keep the old one). `-NoInstallerPassword` builds one anyone can run.

Building: [docs/INSTALL.md](docs/INSTALL.md). Installing in a parish: **[docs/PARISH-INSTALLATION-GUIDE.md](docs/PARISH-INSTALLATION-GUIDE.md)**.

## Send to phone (QR code)

On a certificate page, **Send to phone** shows a QR code; a phone on the same Wi-Fi scans it and downloads the PDF straight from the
parish PC (no internet; one download within 10 minutes). Requirements: the installer's *office network* option, the phone on the
same Wi-Fi, and the PC's Wi-Fi set to **Private** in Windows. If the phone keeps loading, the Wi-Fi is probably **Public**
(the installer's firewall rule covers Private/Domain only). Fix it either way, once per PC:

- **Settings:** *Settings → Network & internet → Wi-Fi → click the network name → Network profile type → Private network.*
- **PowerShell (as Administrator):**
  ```powershell
  Set-NetConnectionProfile -InterfaceAlias 'Wi-Fi' -NetworkCategory Private   # list adapters with: Get-NetConnectionProfile
  ```

Full steps: [docs/PARISH-INSTALLATION-GUIDE.md](docs/PARISH-INSTALLATION-GUIDE.md#212-sending-a-certificate-to-a-phone-optional).

## Import rules (old → new)

- The old database is copied to a snapshot and opened read-only; it is never modified.
- Missing tables/columns (other versions of the old system) are reported, not fatal.
- `1000-01-01` / `01/01/1000` "unknown date" placeholders → empty.
- Statuses normalised: `transfer`/`transfered` → TransferredOut, `Married` → MarriedOut.
- Baptism records link to parishioners via `reg_id`; records of non-parishioners are kept unlinked.
- Certificate types are taken from the name (old versions reused `cert_id` numbers for different types).
- Certificate numbering continues after the imported history.
- Anything that needs a human decision (orphaned members, invalid dates, two baptism records for one person)
  is listed in the import report (in the app: **System → Import report**).

## Not built yet

- A vicar / assistant vicar **service history** with end-of-service dates and a one-step handover (discussed; see [docs/decisions.md](docs/decisions.md#open-decisions)).
- Per-diocese certificate templates; Malayalam screen labels.
- An official **logo image** (the identity on the dashboard is set in text for now; the application and installer icon are a placeholder).
- Code signing of the installer (Windows shows an "unknown publisher" warning).
- A central or diocese-level system (each parish is independent by design).
