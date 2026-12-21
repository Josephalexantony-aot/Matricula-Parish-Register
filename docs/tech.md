# Technologies used

Versions are the ones in the current build (see `api/Matricula.Api.csproj` and `web/package.json`).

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
- **Cookie authentication** with roles; **PBKDF2** password hashing (ASP.NET `PasswordHasher`); sign-in lock-out after repeated wrong passwords.
- **Generic module engine** (`api/Modules`): one declaration per register or list (fields, labels, validation, search, filters) drives the API and the screens.
- **Audit log** written automatically on every save; **GUID v7** record ids; `VACUUM INTO` for consistent online backups.
- **Legacy importer** that converts an old PARISH INFO `parish.sl3` database (read-only) into the new schema, with a review report.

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
| **Plus Jakarta Sans** and **Cormorant Garamond** (`@fontsource`) | 5.3 | Fonts, bundled so the app works offline |
| **oxlint** | 1.97 | Code checking |

Also used, without a library:
- **Printing:** certificates and family lists are HTML laid out for A4 and printed by the browser (renders Malayalam correctly); lists can also be downloaded as CSV for Excel.
- **Background animation and glass effects:** plain CSS (`backdrop-filter`, gradients, keyframes), switched off when the PC's "reduce motion" setting is on.
- **Colour themes and grayscale (light mode only):** six themes (Champagne, Ocean, Rose, Forest, Sunset, Lavender) switch the background gradient and accent colour through CSS variables; *Grayscale* is a CSS `filter: grayscale(1)` on the page (not applied when printing). Dark mode is never changed by them. The choice is kept per browser (`web/src/appearance.tsx`).

## Packaging and installation

| Technology | Version | What it is used for |
|---|---|---|
| **.NET self-contained single-file publish** (`win-x64`, `win-x86`) | 10 | One `Matricula.exe` that includes the .NET runtime, so parish PCs need nothing installed |
| **Inno Setup** | 7 | Builds the one-file installer (`Matricula-Setup-x.y.z-x64.exe`): imports the old data, creates the Windows service, firewall rule, shortcuts, upgrades in place |
| **PowerShell** | 5.1 | `deploy\build-release.ps1` (build + installer), `dev.ps1` (development server), `deploy\install-service.ps1` (manual install) |
| **Python** (standard library only) | 3.13 | `deploy\installer\make-icon.py` draws the application icon; not needed on parish PCs |

## Build and development tools

| Tool | Version |
|---|---|
| Node.js | 20 LTS |
| npm | 10 |
| Git | 2.50 |

## Data and security summary

| Topic | Approach |
|---|---|
| Database | SQLite file `C:\ProgramData\Matricula\matricula.db` (development: `api\App_Data`) |
| Backups | Daily automatic (last 30 kept) plus manual, download and restore; a safety copy is taken before every restore |
| Passwords | Salted one-way hashes only; never stored or logged |
| Access | Three levels (Vicar, Parish Secretary, Trustee) enforced on the server, not just hidden in the screens |
| Input | Every database query is parameterised through Entity Framework (the old system built SQL from typed text) |
| Network | Plain HTTP on the office network; not for exposure to the internet |

## The old system (for reference)

Apache HTTP Server 2.4 running about 85 compiled C CGI programs (`.exe`, source code lost), an HTML/jQuery/Bootstrap
front-end, SQLite (`parish.sl3`) and a few Perl scripts. It is only read by the importer and is not part of Matricula.
