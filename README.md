# ParishNext — proof of concept

A replacement for the old PARISH INFO system (Apache + compiled C CGI programs), installed separately in each parish.
This proof of concept covers one complete flow on real data:

**Families → Family → Parishioner → Baptism record (view / edit) → Issue baptism certificate → Print (A4)**

plus the certificate log, parish settings, and the import from the old database with a review report.

Technologies and versions: **[docs/tech.md](docs/tech.md)**. Installing: **[docs/INSTALL.md](docs/INSTALL.md)**.

## Stack

| Part | Technology |
|---|---|
| Backend | ASP.NET Core (.NET 10 LTS), minimal APIs, runs as a Windows service |
| Database | SQLite via EF Core; schema upgrades via EF Core migrations (applied automatically at start) |
| Frontend | React 19 + TypeScript + MUI, built into the backend's `wwwroot` (one program to install) |
| Certificates | HTML print templates printed by the browser (renders Malayalam correctly) |
| Packaging | One self-contained `ParishNext.exe` (no .NET install needed on the parish PC) |

## Layout

```
parish-next/
├── api/                    ASP.NET Core backend
│   ├── Program.cs          host, Windows service, migrations, `import` command
│   ├── Data/               entities, DbContext, Migrations/
│   ├── Import/             LegacyImporter: old parish.sl3 → new schema, with report
│   ├── Endpoints/          REST API (/api/...)
│   └── App_Data/           dev database + import reports (git-ignored, never published)
├── web/                    React frontend (Vite)
│   └── src/pages/          Dashboard, Families, FamilyDetail, ParishionerDetail,
│                           Baptisms, BaptismDetail, Certificates, CertificatePrint,
│                           Settings, ImportReport
└── deploy/install-service.ps1   installs on a parish PC as a Windows service
```

## Develop

Requires the .NET 10 SDK and Node 20+. The development copy is completely separate from an installed copy:

| | Installed | Development |
|---|---|---|
| Address | http://localhost:8585 | http://localhost:5185 (live web app: 5173) |
| Data | `C:\ProgramData\ParishNext\parishnext.db` | `api\App_Data\parishnext.db` |

```powershell
.\dev.ps1          # backend + built screens on http://localhost:5185
.\dev.ps1 -Web     # also the live-reloading web app on http://localhost:5173 (edit web\src)
```

One-time, to fill the development database from the old system (only into an empty database):

```powershell
cd api
$env:DOTNET_ENVIRONMENT = "Development"
dotnet run --no-launch-profile -- import C:\CDMS\database\parish.sl3
```

After changing web screens, `cd web; npm run build` updates what the backend serves on 5185.
After adding or changing entity fields: `dotnet ef migrations add <Name> -o Data/Migrations` in `api`
(installed copies apply migrations automatically on start).

## Build a release and install in a parish

See **[docs/INSTALL.md](docs/INSTALL.md)** — building the installer (`deploy\build-release.ps1`),
installing in a parish, where data lives, upgrades, backups and troubleshooting.

```powershell
.\deploy\build-release.ps1 -Version 1.0.0   # → deploy\output\ParishNext-Setup-1.0.0-x64.exe
```

## Import rules (old → new)

- The old database is copied to a snapshot and opened read-only; it is never modified.
- Missing tables/columns (other versions of the old system) are reported, not fatal.
- `1000-01-01` / `01/01/1000` "unknown date" placeholders → empty.
- Statuses normalised: `transfer`/`transfered` → TransferredOut, `Married` → MarriedOut.
- Baptism records link to parishioners via `reg_id`; records of non-parishioners are kept unlinked.
- Certificate types are taken from the name (old versions reused `cert_id` numbers for different types).
- Certificate numbering continues after the imported history.
- Anything that needs a human decision (orphaned members, invalid dates, two baptism records for one person)
  is listed in the import report (in the app: **Import report**).

## Not in this proof of concept (next steps)

- Login, users and roles
- Add/edit families and parishioners; other registers (communion, confirmation, marriage, death, …)
- Other certificate types and per-diocese templates; Malayalam labels
- Backups (scheduled + USB), the Inno Setup installer and the update mechanism
