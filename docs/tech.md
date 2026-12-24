# Technologies used

Versions are the ones in the current build (see `api/Cdms.Api.csproj` and `web/package.json`).

## Overview

A **web application that runs on the parish PC as a Windows service**. Staff use it in a browser (Edge/Chrome);
other office PCs can connect over the local network. Everything is offline-capable: no cloud services, no internet needed.

```
Browser (React app)  ⇄  HTTP/JSON  ⇄  ASP.NET Core backend (Windows service)  ⇄  SQLite file
```

## Backend

| Technology | Version | What it is used for |
|---|---|---|
| **.NET** (runtime + SDK) | 10 LTS (SDK 10.0.405) | The platform. LTS release: supported for 3 years. |
| **C#** | 14 | Backend language |
| **ASP.NET Core** (minimal APIs) | 10 | HTTP server (Kestrel), routing, JSON, static files, authentication and authorisation |
| **Entity Framework Core** | 10.0.16 | Database access and **migrations** (each new version upgrades the parish database automatically at start) |
| **SQLite** (`Microsoft.EntityFrameworkCore.Sqlite`) | 10.0.16 | The database: one file per parish, no database server to install or maintain |
| **Microsoft.Extensions.Hosting.WindowsServices** | 10.0.16 | Runs the program as a Windows service (starts with Windows, restarts if it stops) |
| `dotnet-ef` (tool) | 10.0.16 | Creates migrations during development |

Built into the backend (no extra packages):
- **No sign-in** (decided 2026-12-23). Only the administrator pages (Backups, Data clean-up) are protected: the administrator password (PBKDF2 hash, ASP.NET `PasswordHasher`) unlocks them with a 30-minute sliding cookie (`AdminEndpoints`); lock-out after five wrong tries per computer; `CDMS.exe reset-admin-password` clears it on the PC.
- **Generic module engine** (`api/Modules`): one declaration per register or list (fields, labels, validation, search, filters) drives the API and the screens.
- **Audit log** written automatically on every save; **GUID v7** record ids; `VACUUM INTO` for consistent online backups.
- **Database migration as a hosted service** (`DatabaseMigrationService`): schema updates run as the service starts, *after* it has connected to Windows' service manager (which allows 30 seconds) and *before* the web server starts listening.
- **Send to phone** (`PhoneShareStore`, `PhoneShareEndpoints`): a certificate PDF is held in memory under a secret 192-bit token for 10 minutes (one download plus a 90-second retry window, at most 20 files of 25 MB); `GET /d/{token}` is the only anonymous endpoint besides sign-in.
- **Search** (`SearchText`, `ModuleEngine`): every typed word must match in some field (any order); entries matching by their own name rank first; `%` and `_` are escaped; an optional name-only mode for pickers.
- **Reports insights** (`GET /api/reports/insights`): sacraments per year, members by age group and gender, for the Reports charts.
- **Legacy importer** that converts an earlier CDMS Parish Info `parish.sl3` database (read-only) into the new schema, with a review report.

## Frontend

| Technology | Version | What it is used for |
|---|---|---|
| **React** | 19.3 | The user interface |
| **TypeScript** | 7.0 | Typed JavaScript for the whole frontend |
| **Vite** | 8.4 | Development server (live reload) and production build |
| **MUI (Material UI)** + **Emotion** | 9.6 / 11.14 | Components (tables, forms, dialogs), customised into the glass look; light and dark themes |
| **React Router** | 7.18 | Pages and navigation |
| **TanStack Query** | 5.108 | Loading, caching and refreshing data from the API |
| **Lucide** (`lucide-react`) | 1.94 | Icons |
| **qrcode** | 1.5 | Draws the QR code for *Send to phone* (loaded only when needed) |
| **html2canvas** + **jsPDF** | 1.4 / 4.2 | Make a certificate PDF in the browser (loaded only when *Save PDF*, *Share* or *Send to phone* is used) |
| **Plus Jakarta Sans**, **Cormorant Garamond**, and the greeting fonts **Great Vibes**, **Dancing Script**, **Playfair Display**, **Chilanka**, **Manjari** (`@fontsource`) | 5.3 | Fonts, bundled so the app works offline (Chilanka and Manjari are the Malayalam faces for the greetings) |
| **oxlint** | 1.97 | Code checking |

Also used, without a library:
- **Printing:** certificates and family lists are HTML laid out for A4 and printed by the browser (renders Malayalam correctly); lists can also be downloaded as CSV for Excel.
- **Background animation and glass effects:** plain CSS (`backdrop-filter`, gradients, keyframes), switched off when the PC's "reduce motion" setting is on.
- **Charts** on the Reports page (sacraments by year, members by age, gender) are drawn as SVG by the app itself (`web/src/components/charts.tsx`): no chart library.
- **Church-season look** (`web/src/liturgy.ts`, `web/src/appearance.tsx`): the season is worked out from the date (Easter by the Meeus/Jones/Butcher algorithm, Advent from Christmas), for the Latin or Syro-Malabar rite; it sets the colours, gentle ornaments, Advent candles and a greeting. Light mode only; dark mode never changes.
- **Family tree** (`web/src/familyTree.ts`): worked out in the browser from the typed parent and spouse names and the "relation to head" text; nothing is stored.
- **Colour themes and grayscale (light mode only):** six themes (Champagne, Ocean, Rose, Forest, Sunset, Blue sky) switch the background gradient and accent colour through CSS variables (Blue sky adds drifting clouds, and a night sky with stars in dark mode); *Grayscale* is a CSS `filter: grayscale(1)` on the page (not applied when printing). Dark mode is not changed by them, except that Blue sky becomes a night sky. The choice is kept per browser (`web/src/appearance.tsx`).

## Packaging and installation

| Technology | Version | What it is used for |
|---|---|---|
| **.NET self-contained single-file publish, ReadyToRun** (`win-x64`, `win-x86`) | 10 | One precompiled `CDMS.exe` that includes the .NET runtime, so parish PCs need nothing installed and the program starts quickly |
| **Inno Setup** | 7 | Builds the one-file installer (`CDMS-Setup-x.y.z-x64.exe`): imports the old data, creates the Windows service and firewall rule, starts the service (waiting and retrying up to three times), shortcuts, upgrades in place |
| **PowerShell** | 5.1 | `deploy\build-release.ps1` (build + installer), `dev.ps1` (development server), `deploy\install-service.ps1` (manual install) |
| **Python** (standard library only) | 3.13 | `deploy\installer\make-icon.py` draws the application icon; not needed on parish PCs |

## Build and development tools

| Tool | Version |
|---|---|
| Node.js | 20 LTS |
| npm | 10 |
| Git | 2.50 |
| GitHub CLI (`gh`) | pull requests; work goes through pull requests to `main` |

## Data and security summary

| Topic | Approach |
|---|---|
| Database | SQLite file `C:\ProgramData\CDMS\cdms.db` (development: `api\App_Data`) |
| Backups | Daily automatic (last 30 kept) plus manual, download and restore; a safety copy is taken before every restore |
| Passwords | Salted one-way hashes only; never stored or logged |
| Access | Three levels (Vicar, Parish Secretary, Trustee) enforced on the server, not just hidden in the screens |
| Input | Every database query is parameterised through Entity Framework (the old system built SQL from typed text) |
| Network | Plain HTTP on the office network; not for exposure to the internet |
| Send to phone | A random 192-bit link valid for 10 minutes and one download (plus a 90-second retry window); the file is held in memory only, never written to disk; upload, status and cancel need a Vicar or Parish Secretary sign-in; the installer's firewall rule covers Private and Domain networks only |
| Service start | The program connects to Windows' service manager in 2 to 4 seconds (the limit is 30); migrations run afterwards but before the web server starts |

## The old system (for reference)

Apache HTTP Server 2.4 running about 85 compiled C CGI programs (`.exe`, source code lost), an HTML/jQuery/Bootstrap
front-end, SQLite (`parish.sl3`) and a few Perl scripts. It is only read by the importer; the new program does not contain any of it.
