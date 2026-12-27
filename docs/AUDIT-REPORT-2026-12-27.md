# CDMS — Application audit report

**Date:** 27 December 2026 · **Version audited:** working copy after 1.8.0 (branch `release/v1.7.0`, uncommitted changes included) · **Scope:** the whole repository `parish-next` — API (`api/`), web app (`web/`), installer and scripts (`deploy/`), docs.
**Method:** code review of every layer (four parallel reviews plus my own verification of the key findings), dependency scans, type check, linter, production build, and live checks against a **copy** of the development database on a separate port. No production data, live installation or external system was touched; no code was changed.

---

## A. Executive summary

**Overall health: good foundations, a few real risks to fix before wider roll-out.** There is no injection, no unsafe HTML rendering, no path traversal, no secrets in the repository, no known-vulnerable dependency, and the code is consistent and well documented. The risks come mostly from two places: (1) the deliberate "no sign-in" design leaves a few doors wider than intended — above all, the open **Download Backup** hands out the whole database including the administrator password hashes; and (2) the newer multi-user features (member ↔ register sync, automatic numbering) have no protection against two people editing at the same time.

| Severity | Count |
|---|---|
| Critical | 0 |
| High | 2 |
| Medium | 15 |
| Low | 21 |
| Info | 8 |

**Most significant security risks**
1. **H-1** — `GET /api/backup/download` needs no password and returns the full database, including the administrator password hashes; anyone who can reach the program (any device on the office network in LAN mode, or a malicious web page via H-1/M-1) can take every record and attack the admin password offline. *Confirmed live on a test copy.*
2. **M-1** — any `Host` header is accepted, so a malicious web page opened on the parish PC can read and change all data through the browser even when LAN access is off (DNS rebinding). *Server side confirmed live.*
3. **M-2 / M-3** — the data folder is readable (and writable for new files) by every Windows user, and the service runs as LocalSystem.

**Most significant functional risks**
1. **H-2** — a form left open while someone else corrects a record silently undoes that correction when saved — and the member ↔ register sync then spreads the old value to every linked register entry.
2. **M-9** — the start-up date carry-over re-fills dates that users have deliberately cleared, and can overwrite the 2nd/3rd banns dates, on every restart.
3. **M-12** — the Issue Certificate page crashes when it is the first page loaded (e.g. F5 on it): a React hook is called after an early return.
4. **M-14** — leaving a date box with an incomplete date erases the date that was saved before.

**Production readiness:** fix H-1, H-2, M-1, M-9, M-12, M-14 before installing in more parishes; M-2/M-3 and the upgrade safety items (M-7, M-8) in the next installer.

---

## B. Architecture overview

- **Deployment:** one Windows PC per parish; Windows service `CDMS` (`CDMS.exe`, self-contained .NET 10) on HTTP port 8585, `localhost` only by default, optionally `0.0.0.0` + firewall rule for other office PCs. Data in `C:\ProgramData\CDMS\cdms.db` (SQLite, default rollback journal), daily automatic backups (`VACUUM INTO`). Installer: Inno Setup (`deploy/installer/CDMS.iss`), built by `deploy/build-release.ps1`.
- **API** (`api/`): ASP.NET Core minimal API + EF Core. A generic module engine (`Modules/ModuleEngine.cs`) serves ~40 record types declared in `Modules/Catalog*.cs` (list/get/save/delete, validation, hidden/read-only fields); `MemberSync` keeps members and register entries in step; certificates (`Endpoints/CertificateEndpoints.cs`) are issued/updated with revisions; reports, calendar, attention, ward dashboard; backups/restore and clean-up; phone-share (QR) of PDFs; one-time import from the old system (command line only).
- **Access model:** **no sign-in by design** — every `/api` endpoint is open to whoever can reach the port, except `/api/backups/*` and `/api/cleanup/*`, which need the administrator password (cookie `cdms_admin`, PBKDF2 hashes in `Users`).
- **Web** (`web/`): React 19 + MUI 9 + react-query + react-router, built into `api/wwwroot`, same origin as the API. Certificates are rendered client-side (JSX templates) and turned into PDF with jspdf/html2canvas.
- **Key data flows:** register editor → `PUT /api/m/{module}/{id}` → engine validate → `MemberSync` → `SaveChanges` → certificate name refresh; issue → `POST /api/certificates/issue` (transaction, one certificate per type/record/party, revisions); after any save the web app refetches every visible query.

---

## C. Findings by severity

Each finding: ID · category · location · what · why it matters · trigger · impact · how to validate · fix · regression test · confidence.

### High

**H-1 · Security (CWE-200/522, OWASP A01) · `api/Endpoints/SystemEndpoints.cs:16-23`**
- **What:** `GET /api/backup/download` is not behind the admin policy; it streams a complete copy of the database — including the `Users` table with the administrator (and any old Vicar-account) password hashes.
- **Why / impact:** defeats the admin password: the hashes (PBKDF2-SHA512, 100k iterations, minimum length 8) can be guessed offline without any lockout; with the password an attacker can restore any database over the real one (`/api/backups/restore-upload`) or run clean-up. Also hands every record to any device on the office Wi-Fi in LAN mode. Each download also writes a full temp copy (disk use; the temp file is not deleted if the audit save throws).
- **Trigger:** one HTTP request from anyone who can reach port 8585 (LAN mode, or via M-1).
- **Validate:** *done* — on a test copy, `curl -H "Host: evil.example" http://localhost:5199/api/backup/download` returned 200 and the file contained 2 `Users` rows with password hashes.
- **Fix:** strip secrets from the downloaded copy (`UPDATE Users SET PasswordHash=''` on the temp copy before streaming) **and/or** require the admin password for the download; limit to one download at a time; `try/finally` around the temp file.
- **Test:** download → assert no non-empty `PasswordHash`; (if gated) anonymous download → 401.
- **Confidence:** Confirmed.

**H-2 · Data integrity / concurrency · `api/Modules/ModuleEngine.cs:258-285`, `api/Modules/MemberSync.cs:140-154`, `web/src/pages/ModuleRecord.tsx:151`, `web/src/components/RegisterEditor.tsx:109`**
- **What:** forms send back every field from the copy they loaded (hidden fields too) and the server has no concurrency check (`UpdatedAt` exists but is not compared). A form left open overwrites newer values. Because `MemberSync` sees the register entries holding the newer value as "matching the member's old value", it then copies the stale value into **all** linked register entries.
- **Trigger:** member M open in Edit (tab/PC A); meanwhile M's baptism entry is corrected (tab/PC B, or the certificate window), which updates M; A saves any change.
- **Impact:** the correction is silently lost on the member and on every linked Baptism/Communion/Confirmation/Death/Betrothal/Marriage entry; certificates reprint the old value. (Visible in the activity log only.)
- **Validate:** steps above on a test copy; the baptism entry shows the old name again.
- **Fix:** send `updatedAt` with each PUT and answer 409 ("changed by someone else — reload") when it differs; preferably also send only the fields the user changed (the Issue window already does).
- **Test:** PUT with an outdated `updatedAt` → 409 and no register entry changes.
- **Confidence:** Confirmed by code trace (both I and the data review traced it; I wrote MemberSync's push rule).

### Medium

**M-1 · Security (CWE-350/346) · `api/appsettings.json:9` (`"AllowedHosts": "*"`), no host filtering/CORS anywhere** — any `Host` header is accepted, so a malicious web page opened on the parish PC can use DNS rebinding to become "same-origin" with `localhost:8585` and read, change or delete records and download the database (H-1) — even with LAN access off. *Validated:* `Host: evil.example` → 200 on `/api/stats` and the backup download. Browser protections (Chrome's local-network access) reduce but do not remove it. **Fix:** allow-list hosts (`localhost;127.0.0.1;[::1]` plus the machine name/IPs in LAN mode, written by the installer). **Test:** foreign Host → 400. *Likely (server side confirmed; browser exploitability varies).*

**M-2 · Security / deployment (CWE-732) · `deploy/installer/CDMS.iss:69-70` (no `Permissions`), `api/Data/ParishDbContext.cs:173`** — `C:\ProgramData\CDMS` inherits ProgramData rights: every Windows user can **read** `cdms.db`, all backups and import reports, and **create** files there (`icacls` on this PC: `Users:(RX)` + `(WD,AD,WEA,WA)`). A planted backup file appears in the admin's restore list; a planted `cdms.db-journal` could be replayed into the database by the service. **Fix:** set the folder to SYSTEM + Administrators only (and the service account, M-3) on every install/upgrade. *Confirmed (read/create); journal tampering Likely, not exploited.*

**M-3 · Security / deployment · `CDMS.iss:298`, `deploy/install-service.ps1:98`** — the service runs as **LocalSystem**; any future code-execution or file-write bug in an unauthenticated network service becomes full control of the PC. Program files are not user-writable (checked). **Fix:** run as the virtual account `NT SERVICE\CDMS` with Modify on the data folder only. *Confirmed.*

**M-4 · Security (CWE-306) · `api/Endpoints/AdminEndpoints.cs:44-63`, `api/Program.cs:138-154`** — `POST /api/admin/setup` works for anyone while no administrator password exists: on a fresh LAN install before the vicar sets it, or after `reset-admin-password`. The first device to call it becomes administrator (can restore/overwrite the database, lock the vicar out). **Fix:** allow setup only from the parish PC itself (loopback), or set the password in the installer/reset command. *Confirmed.*

**M-5 · Security (CWE-307/362) · `AdminEndpoints.cs:65-86`** — the "5 wrong passwords → 5 minutes" lockout is checked before and counted after the slow hash check, so parallel requests all get through; counting is per IP (IPv6 rotation), the counter never shrinks, and each attempt costs one PBKDF2 per admin account (CPU). **Fix:** count the attempt before verifying (or a per-IP lock) plus a global rate limiter on unlock. *Confirmed in code.*

**M-6 · Security (CWE-613) · `AdminEndpoints.cs:71-72, 97-103`** — unlock accepts the password of **any** active Admin-role account; *change password* re-hashes only the current one. On upgraded parishes with several old Vicar accounts, a former vicar's (possibly weak) password keeps opening Backups/Clean-up, and those hashes leak via H-1. Your dev data has only **one** active Admin account (checked), so it does not apply there today. **Fix:** unlock only the single administrator account, or deactivate other Admin accounts on change-password. *Confirmed in code.*

**M-7 · Data integrity / operations · `api/Services/BackupService.cs:96-111`, `SystemEndpoints.cs:53-66`** — restore copies the backup over the live file (`File.Copy(overwrite)`) while other PCs' requests may be writing; `ClearAllPools` only closes idle connections; `-journal` is not removed (a hot journal could be rolled back into the restored file); a power cut mid-copy leaves a truncated database; upload-restore is limited by Kestrel's default 30 MB body size (a database with attachments may exceed it); restoring also silently brings back that backup's admin password. A "before restore" backup is taken first (mitigation). **Fix:** restore through SQLite's online backup API into the live connection (atomic), or copy to a temp file and replace under a maintenance mode that rejects requests; raise the size limit on that endpoint; warn about the password. *Confirmed by code; corruption race not reproduced.*

**M-8 · Operations / data safety · `api/Services/DatabaseMigrationService.cs:13-21`, `CDMS.iss` (no version check)** — schema upgrades run on start with no backup taken first (the newest automatic backup can be 24 h old); installing an **older** setup over a newer database is not blocked (old setups 1.1–1.8 exist in `deploy/output`) and the old program would then run against an unknown schema. **Fix:** `VACUUM INTO cdms-before-upgrade-….db` when migrations are pending; installer refuses (or warns on) downgrades, or the app refuses to start with unknown migrations. *Confirmed.*

**M-9 · Data integrity · `api/Services/LegacyDates.cs:36-72` (banns 53-57), run on every start from `DatabaseMigrationService.cs:21`** — the old-text → date carry-over fills any empty date whose old text exists, **every start**. A date a user deliberately cleared (e.g. a wrong holy communion or confirmation date) comes back after the next restart; for betrothals, if *First Sunday* is empty, *Second* and *Third Sunday* are overwritten (or cleared) from the old text, losing typed dates. **Fix:** run the carry-over once (record that it ran) and never touch banns 2/3 when set. **Test:** clear a date, run FillAsync again, date stays empty. *Confirmed (I wrote this code).*

**M-10 · Data integrity / concurrency · `api/Modules/Catalog.Registers.cs:410-417, 439-452`, `api/Modules/Catalog.cs:140`** — automatic registration numbers ("8/2026") and family numbers are "highest + 1" computed outside a transaction and inserted later; the indexes are deliberately not unique (old duplicates). Two PCs saving new entries in the same register/year at the same moment get the same number. Receipt/voucher numbers (`Catalog.Accounts.cs:75,113`) have a unique index, so the loser just gets an error 500. **Fix:** wrap the engine's save in one database transaction (`BEGIN IMMEDIATE` on SQLite serialises writers) — this also fixes L-6. *Likely (window is real; frequency depends on use).*

**M-11 · Functional · `api/Modules/MemberSync.cs:96-98`** — every save of a death entry (even a remark) forces the linked member to *Deceased*; moving a wrongly linked death entry from member A to B leaves A *Deceased* with no note; deleting a death (or marriage) entry leaves the member's status/marriage unchanged; a deliberately reset status is re-forced on the next edit. **Fix:** set *Deceased* only for a new entry or a changed link; note/flag the previously linked member. *Confirmed.*

**M-12 · Functional / reliability · `web/src/pages/IssueCertificate.tsx:99-107`** — a `useEffect` is called **after** the early `return <Loading/>` (the linter reports `rules-of-hooks` as an error). When the page is the first one loaded (F5 on it, or a bookmark) the hook count changes between renders and React throws — the page crashes. Introduced with the "scroll to step 2" change. **Fix:** move the effect above the early returns. **Test:** load `/certificates/issue` directly. *Confirmed (linter + code).*

**M-13 · Functional / navigation · `web/src/components/RegisterEditor.tsx:238-240`, `CertificatePreview.tsx:89`, `CertificatePrint.tsx:282-286`** — after *Save & issue* on a **new** entry, the print page's *Back* (and the browser Back) returns to the pre-filled *New …* form, which looks unsaved; saving it again creates a duplicate entry. **Fix:** after saving, replace the URL with the saved record's page before opening the Issue window, and pass that as `back`. *Confirmed by code.*

**M-14 · Data integrity / validation · `web/src/components/DateInput.tsx:52, 63`** — leaving a date box that holds an incomplete/impossible date calls `onChange(null)`: the previously saved date is erased on save with only a red hint; pressing Enter without leaving keeps the old date although the box shows something else. **Fix:** keep the last valid value, report "invalid" to the form and block saving until fixed. *Confirmed.*

**M-15 · Reliability · `web/src/main.tsx:50-61`** — no error boundary in the app (only the register editor's sheet guard): any unexpected record shape that makes a page or certificate template throw blanks the whole screen and loses unsaved input. **Fix:** a top-level boundary around the routes (reset on navigation) and one around the certificate in the Issue window and print page. *Confirmed.*

### Low

| ID | Category | Location | Issue | Fix | Confidence |
|---|---|---|---|---|---|
| L-1 | Security | `Program.cs:37-50` | Changing/resetting the admin password does not end existing admin sessions (sliding 30-min cookie, no version check, no absolute lifetime). | Password-version claim checked in `OnValidatePrincipal`; absolute lifetime. | Confirmed |
| L-2 | Security | `CDMS.iss:292-304`, `Program.cs:42-45` | LAN mode is plain HTTP: the admin password, cookie and certificate PDFs cross the Wi-Fi unencrypted; the firewall rule has no `remoteip` limit. | `remoteip=localsubnet`; optional HTTPS with a per-PC certificate; document WPA2/3, no guest access. | Confirmed |
| L-3 | Security | (global) | No `X-Frame-Options`/CSP `frame-ancestors`, no global `nosniff`; multipart attachment upload and phone-share upload accept cross-site "simple" requests (need a record GUID / only fill share slots). | Add the headers; require a custom header or check `Origin` on state-changing requests. | Confirmed |
| L-4 | Security / DoS | `Services/PhoneShareStore.cs:254-277` | Anyone can fill the 20 × 25 MB phone-share slots (≈500 MB RAM for 10 min), blocking staff and letting the PC hand any PDF to phones. | Total-bytes cap; accept uploads only from the app (see L-3). | Confirmed |
| L-5 | Security | `api/Endpoints/AttachmentEndpoints.cs`, `ModuleEndpoints.cs:83`, `CleanupEndpoints.cs:98`, `ModuleEngine.cs:324-328` | Attachment deletions and clean-up bulk deletes bypass the per-record audit; attachments are recoverable only from backups. | Log a "Detach"/"Delete" entry per record. | Confirmed |
| L-6 | Data integrity | `ModuleEngine.cs:295-298` | The certificate-name refresh is a second, separate save: if it fails the user sees an error although the record was saved; retrying a *new* entry duplicates it. | Same transaction as M-10. | Confirmed |
| L-7 | Data integrity | `ModuleEndpoints.cs:79-83` | Delete check, delete and attachment delete are three steps (small race); the attachment delete filters by `RecordId` only (full table scan). | One transaction; filter by module too. | Confirmed |
| L-8 | Validation | `MemberSync.cs:83, 153` | Values copied by the sync skip the target record's validation (e.g. a date of birth after the baptism date), so that record later refuses to save on a field the user did not touch. | Re-check date order on synced records; skip with a note on conflict. | Confirmed |
| L-9 | Functional | `Catalog.cs:215-226` | The family's *head of family* name is updated only when a member is marked head; moving/unmarking/renaming the head leaves it stale. | Recompute on any change of head/name/family. | Confirmed |
| L-10 | Functional | `api/Endpoints/WardEndpoints.cs:82-85` | Ward page "coming month" misses 29-February birthdays/anniversaries in non-leap years (Parish Today handles it). | Reuse the calendar's anniversary logic. | Confirmed |
| L-11 | API | `CertificateEndpoints.cs:38`, `ParishEndpoints.cs:45`, `SystemEndpoints.cs:81` | `Skip` uses the raw `pageSize` while `Take` uses the clamped one → records skipped for `pageSize` > limit (the app never sends that); audit paging can overflow. | Clamp once. | Confirmed |
| L-12 | API | `ModuleEngine.cs` (body parsing) | A JSON array body to `/api/m/{module}` throws → 500 instead of 400. | Validate the body is an object. | Confirmed |
| L-13 | Functional | `web/src/components/RegisterEditor.tsx:177, 247-255` | The certificate-preview guard never recovers: after one render error it keeps saying "will appear once more details are filled in". | Reset the guard when the form changes. | Confirmed |
| L-14 | Navigation | `web/src/App.tsx:336` | The top-bar *Back* can leave the app (after a "replace" navigation on the first page the key is no longer `default`); *Cancel* buttons use `nav(-1)` likewise. | Track in-app history depth; fall back to a parent page. | Confirmed |
| L-15 | Performance | `web/src/main.tsx:22` + local invalidations | After every save all visible queries refetch, then local invalidations restart the same requests (clean-up rescans up to 3×); fetches ignore the abort signal. | Keep the global refresh, remove the local duplicates, pass `signal` to `fetch`. | Likely |
| L-16 | Performance | `web/src/App.tsx:22-45` | Main bundle 993 kB (no page is loaded on demand); PDF/QR libraries already are. | `React.lazy` per route. | Confirmed (build output) |
| L-17 | Performance | `web/src/components/Splash.tsx:46` | `?t=${Date.now()}` re-downloads the 2.07 MB opening animation on every render (twice per opening, restarting it during the fade). | Compute the URL once; trim the file. | Confirmed |
| L-18 | Functional | `web/src/components/SendToPhone.tsx:28-41, 71` | Closing "Send to phone" while preparing leaves the share link live for 10 minutes. | Delete the share when cancelled/unmounted. | Confirmed |
| L-19 | Functional | `web/src/components/CertificatePreview.tsx:66-71` | The Issue window's "fields printed" list is not reset when switching Groom/Bride, so both sides' fields show. | Reset on party change. | Confirmed |
| L-20 | Performance | `CertificateEndpoints.cs:205-240`; `:266`, `DeleteGuard.cs:13` | Family certificates (Aalmasthithi/Transfer) run several hundred queries (N+1); certificate look-ups by `SourceId` alone scan the table (no index), on every record save. | One query per register for all members; index `Certificates(SourceId)`. | Confirmed |
| L-21 | Operations | `CDMS.iss:162, 188-196, 221-230, 292, 339-347`; `BackupService.cs` | Installer: service stop not confirmed (fixed 5 s wait); upgrade data copy not verified; once LAN access is on it cannot be turned off by reinstalling (docs say it can); "copy failed" message says "nothing was changed" after files are installed. Backups: same disk only; migrated backups get a new date (first automatic backup delayed); manual/pre-restore backups never pruned; partial backup on a full disk may look valid. | Poll until stopped, integrity-check the copy, honour the LAN choice, move the copy before file installation; timestamp from the file name, write-then-rename, optional second backup location. | Confirmed (partial-backup case needs verification) |

### Informational

- **I-1 · Redirect hardening** — `returnTo`/`back` are accepted when they start with `/` (`RegisterEditor.tsx:119`, `ModuleRecord.tsx:161`, `MemberEntry.tsx:130`, `CertificatePrint.tsx:283`); `//evil.com` is neutralised today only by react-router's path normalisation. Require `^\/(?![\/\\])`.
- **I-2 · No WAL mode** (`Program.cs:27`): large report/attention reads block writers (they wait, 30 s timeout). `PRAGMA journal_mode=WAL` once at start also helps M-7.
- **I-3 · Supply chain**: `build-release.ps1:34` uses `npm install` (not `npm ci`) unless `-Clean`; installer and exe are not code-signed (SmartScreen warnings); no published checksums. .NET packages are one major version behind (10.0.16 vs 11.0.1) — no known vulnerabilities.
- **I-4 · Docs out of date**: installation guide says "written for 1.4.2", has a broken anchor, says "everyone signs in again once", describes only the ParishNext upgrade; `docs/tech.md:88` mentions a sign-in for phone-share; `dev.ps1` header mentions the old data folder.
- **I-5 · Information exposure (minor)**: `/api/import/latest` reveals the old database's local path; `/api/phone-share` lists the PC's private IPs; the dev server binds `0.0.0.0:5185` (developer PC only; excluded from the installer).
- **I-6 · Dead code / duplication**: unused `IssueDialog` (`components/certificates.tsx`), `QuickRecordButton`, `Placeholder`; the URL-prefill and save→notes→return logic is copied in RecordForm/RegisterEditor/MemberEntry; click-to-field logic copied between RegisterEditor and CertificatePreview.
- **I-7 · No automated tests** at all (unit, integration or end-to-end); oxlint reports 1 error (M-12) and ~40 warnings (mostly fast-refresh export style, a few setState-in-effect).
- **I-8 · Office files** (`.doc/.xls`) are accepted as attachments without content checks; SVG/HTML are excluded and downloads are sent as attachments with `nosniff` (acceptable).

---

## D. Security assessment

| Area | Assessment |
|---|---|
| Authentication / authorization | No sign-in by design; the only gate (administrator password for Backups and Clean-up) is sound in itself (PBKDF2, HttpOnly + SameSite=Strict cookie, 401 not redirect, routes correctly protected) but is undermined by **H-1** (hashes downloadable), **M-4** (unset password claimable), **M-5** (lockout race), **M-6** (old accounts), **L-1** (sessions survive a password change). |
| API | Generic engine writes only declared, non-read-only fields — no mass assignment of `Id`/timestamps; select options, lengths, dates and references validated; delete guard blocks deletes with certificates/references; paging clamped (minor L-11). Open endpoints by design; the risky one is **H-1**. |
| Data isolation | Single parish, single database — no tenant boundary to cross. On the PC itself the database is readable by every Windows user (**M-2**). |
| Injection | None found: EF queries; the only raw SQL uses model/code identifiers; LIKE escaping correct; `VACUUM INTO` parameterised; sort keys allow-listed. |
| Frontend | No `dangerouslySetInnerHTML`/`innerHTML`/`eval`; all user data rendered through JSX (escaped); localStorage holds UI preferences only; redirects safe today (I-1). Missing anti-framing headers (L-3). |
| Files | Backup names strictly validated (no traversal); uploaded backups checked to be SQLite with the expected tables; attachments: 10 MB cap, extension allow-list, magic bytes, safe filenames, `nosniff`. Restore robustness: **M-7**. |
| Infrastructure | HTTP only on LAN (L-2); service as LocalSystem (**M-3**); host header not checked (**M-1**); no secrets in the repo or config; production runs without the developer exception page. |
| Dependencies | `npm audit`: 0 vulnerabilities. `dotnet list package --vulnerable --include-transitive`: none. |

---

## E. Functional and edge-case assessment

- **Concurrent editing** (several office PCs): last write wins silently (**H-2**); same automatic numbers possible (**M-10**); restore while others work (**M-7**).
- **Restart behaviour:** cleared dates come back (**M-9**); schema upgrade without a fresh backup (**M-8**).
- **Member ↔ register sync:** correct in normal single-user use (tested this week for every register, both directions); edge cases **H-2**, **M-11**, **L-8**.
- **Navigation:** duplicate entries after *Save & issue* + Back (**M-13**); top-bar Back can leave the app (**L-14**).
- **Input:** incomplete dates erase saved dates (**M-14**); JSON array bodies → 500 (L-12).
- **Crashes:** Issue Certificate page on first load (**M-12**); no error boundary (**M-15**); stuck preview guard (L-13).
- **Checked and fine:** certificate serial numbers (transaction + unique index); one certificate per type/record/party; New member with registers is all-or-nothing; importer refuses a non-empty database and runs in one transaction; age calculations and Parish Today leap-day handling; startup order (migrations before the web server); no dangling member/family links in your data (checked on a copy); double-submit protection on all save/issue/restore buttons; effects clean up their timers and listeners.

---

## F. Performance and scalability

At one parish's size (≈2,000 members, ≈470 families) performance is adequate. Watch-points as data and simultaneous users grow:
- family certificates' N+1 queries and certificate look-ups without an index (**L-20**);
- every save refetches every visible query, with duplicate requests (**L-15**);
- 993 kB main bundle (**L-16**) and the 2 MB splash re-downloaded (**L-17**);
- rollback-journal mode makes long reads block writers (**I-2**);
- the register editor re-renders the whole certificate on each keystroke (acceptable; `useDeferredValue` would help on slow PCs).

---

## G. Testing results

| Tool / test | Result |
|---|---|
| `npx tsc -b` (type check) | Pass, no errors |
| `npm run build` (production build) | Pass; warning: main chunk 993 kB |
| `npx oxlint` | **1 error** (`rules-of-hooks`, M-12), ~40 warnings |
| `npm audit` | 0 vulnerabilities |
| `dotnet build` | 0 errors |
| `dotnet list package --vulnerable --include-transitive` | No vulnerable packages |
| `dotnet list package --outdated` | EF Core / Hosting 10.0.16 → 11.0.1 available |
| Unit / integration / E2E tests | **None exist** in the repository |
| Live checks on a copy of the dev database (port 5199) | H-1 and M-1 reproduced; admin account count (1 active); no dangling links; earlier this week: member ↔ register sync for all six registers, certificate update/revisions, Married/Divorced rule |
| Not run | Browser-based testing of the UI; DNS-rebinding in a real browser; restore under concurrent load; installer upgrade on a real older install; hot-journal tampering |

---

## H. Prioritized remediation plan

1. **Security quick wins (one small release):** H-1 (strip hashes / gate the download), M-1 (host allow-list), M-4 (setup from the PC only), M-5 (unlock rate limit), M-6 (single admin account), L-1, L-3 (headers).
2. **Data integrity:** H-2 (concurrency check + send only changed fields), M-9 (run the date carry-over once), M-10 + L-6 (one transaction per save), M-11, M-14, L-8.
3. **Business functionality:** M-12 (Issue Certificate crash), M-13 (duplicate after Save & issue), M-15 (error boundary), L-13, L-19, L-9, L-10.
4. **Production reliability (next installer):** M-2 + M-3 (folder rights, service account), M-7 (atomic restore + maintenance mode), M-8 (backup before upgrade, downgrade guard), L-21, I-2 (WAL).
5. **Performance:** L-20 (index + N+1), L-15, L-16, L-17.
6. **Maintainability:** add tests for the scenarios above (sync revert, parallel numbering, date carry-over idempotency, death-link move, restore), remove dead code, de-duplicate the form logic, update docs (I-4), `npm ci` + code signing (I-3).

---

## I. Areas requiring further investigation

- Whether current browsers block DNS rebinding to `localhost:8585` / the LAN IP (M-1).
- Restore while other PCs are writing, and whether `File.Copy` can overwrite the open database on the parish PC (M-7).
- Hot-journal tampering by a standard Windows user (M-2).
- Partial backup files on a full disk (L-21).
- How many active Admin accounts exist in other parishes' upgraded databases (M-6).
- Whether any certificate template throws on real legacy data in other parishes (M-15 / L-13).
- Installer upgrade from a real older install (1.1–1.6) end to end.
- Real-world frequency of simultaneous new entries on two PCs (M-10).
