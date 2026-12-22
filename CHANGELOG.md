# Changelog

All notable changes to CDMS Parish Info (formerly called Matricula during development) are listed here, newest first.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow `MAJOR.MINOR.PATCH`.
**Keep this file up to date:** add a line under *Unreleased* with every change, and move it under a new version heading when the installer is built.

## [Unreleased]

## [1.5.0] - 2026-12-22

### Changed
- **Clouds (Blue sky theme)** are bigger and lighter, with soft, diffused edges that melt into the sky.
- **The application is now called CDMS** (Centralized Data Management System, Diocese of Kothamangalam), **Parish Info**, its official name; "Matricula" was a working name and no longer appears on screen. Renamed in the browser tab, the sign-in and first-run screens, the sidebar, messages, the installer (Apps list, Start menu and desktop shortcut "CDMS Parish Info", the Windows service's display name, the setup file `CDMS-Setup-x.y.z-x64.exe`), the program's file properties and all documents.
- **Internal names are unchanged on purpose** so installed copies upgrade in place and nobody's data has to move: the program file `Matricula.exe`, the Windows service name `Matricula` (`Start-Service Matricula`), the data folder `C:\ProgramData\Matricula` and the database `matricula.db`. The installer removes the old "Matricula" Start-menu and desktop shortcuts when it upgrades.
- **Dashboard:** the top of the page is now a centred masthead with no card around it: a blue screen badge, "DIOCESE OF KOTHAMANGALAM" between two fine rules, a very large "CDMS", "CENTRALIZED DATA MANAGEMENT SYSTEM", a diamond divider and "PARISH INFO", with the season wish underneath. "Good morning" and "Here is what is happening in the parish today" are gone, and so is the parish profile. The sidebar and the sign-in screens carry a smaller version of the same identity, and **the sidebar shows the church name** (falls back to the parish name) instead of the place. There is no logo file: the identity is set in text and colour, and scales down for narrow windows.

- **Dashboard buttons:** *Quick Record* moved from the top bar to the top-left corner of the CDMS masthead, and a matching **Issue Certificate** button was added in the top-right corner. Both are pills in the blue family of the CDMS name (Quick Record azure, Issue Certificate deep indigo) with white text and the icon in a small circle. On Issue Certificate a light wave keeps spreading from its icon circle to catch the eye; the button itself never blinks or moves (the wave is still when Windows animations are off). Quick Record is now on the dashboard only; the top bar keeps search, notifications, appearance, the date and the season.
- **Dashboard, Ward Population & Families:** the bars use a soft pastel range (blue, sky, periwinkle, mint, lavender), thin and flat, instead of strong rainbow colours.
- **Colour themes:** *Lavender* is gone; **Blue sky** is new: a sky-blue background with soft white clouds drifting slowly across it (light mode). The clouds are generated, not drawn: each is made of many puffs of random sizes with ragged, soft edges, a flat base and a faint blue-grey underside, and they bob gently as they drift, so no two look alike. In **dark mode** the Blue sky theme becomes a **night sky with twinkling stars**; every other theme's dark mode is unchanged. Clouds and stars stand still when Windows animations are off and are never printed. (Someone who had chosen Lavender falls back to the default theme.)
- **Dashboard:** a soft glow sits behind the season wish ("Blessed Advent — the Lord is near."): a halo in the season's colour in light mode, gold in dark mode.
- **Search box:** the "Ctrl K" badge is gone; an **X** appears while something is typed and clears it (Esc clears too).
- **Fonts:** "PARISH INFO" is set in the same elegant serif as the headings (Cormorant Garamond, semi-bold, widely spaced), and **every page heading** (Families, Settings, Certificates, the registers and so on) now uses the large serif heading of the Reports page.

### Fixed
- **The application flashed between light and dark when a page loaded** for anyone using dark mode: the first frame was drawn light, then it switched to dark and the background faded slowly across. The light/dark choice (or the PC's setting) is now applied before anything is drawn (a small script in `index.html`), the app starts in the same mode, the `dark` class is no longer removed and re-added while starting, and the background no longer fades between the two looks. Measured in a browser: 0 switches (it was 1 on every load, plus a 1.2-second fade).

### Added
### Added
- **Data clean-up** (*System → Data clean-up*, Vicar level): finds register entries and members that are **copies of each other** and removes the extra copies safely. The old system had no duplicate check and could save one entry hundreds of times; in one parish's data a single person's records had been copied about 2,765 times (284 members, 826 baptisms, 827 communions, 824 marriages, 14 deaths…), which inflated every count and caused 85% of the import findings.
  - **Scan** (read-only): groups entries that are identical in every field (or identical except the registration number), shows which copy is kept and which would go, and can be downloaded as a list for the vicar to sign off. Groups of 10 or more identical copies are ticked for you; smaller groups are never ticked.
  - **Clean up:** needs typing `CLEAN`; takes a **full backup first** (*Before clean-up*, in *System → Backups*); always keeps one copy per group; never removes a copy that a certificate was issued from or that has photos or documents; copies that other records still point to are left alone and reported; writes one entry per group to the Activity log.
  - Takes about 3 seconds for 2,765 copies. Tested on a copy of real data: members 2,606 → 2,323, baptisms 2,997 → 2,174, communions 2,591 → 1,766, marriages 1,808 → 987, deaths 70 → 57.
- Links to the new screen from *Data review* and the *Import report*.
- Documentation: `docs/build/data-cleanup.md`, decision 12 in `docs/decisions.md`, and a clean-up step in the parish installation guide.

### Changed
- **The dashboard's *Needs Attention* number and the *Import report* are now live.** They used to count every finding in the one-time import report, so nothing could change them. A finding now counts only while its record still exists and has not been edited since the import: removing copies with the data clean-up, or fixing a record, reviews its findings. The card reads, for example, "665 · Import findings to review · 3,846 already reviewed"; the Import report page says how many are still open and can show the reviewed ones too. ("Parish details missing" is reviewed once the parish details are filled in.) On a copy of real data the number fell from 4,510 to 666 after the clean-up.
- **Import report:** the list of findings is now paged (25, 50, 100 or 200 per page) instead of stopping at "the first 300", so every finding can be reached.
- The "may this record be deleted?" rule is now one shared piece of code (`DeleteGuard`) used by the Delete button and by the clean-up; its behaviour is unchanged.
- *System → Backups* shows a new kind, **Before clean-up**.

### Added
- **`docs/PARISH-INSTALLATION-GUIDE.md`:** a separate, step-by-step guide for installing Matricula in each parish (what to bring, the installer's pages, the first sign-in, checking the imported records, printing a test certificate, the first backup, other office PCs, *Send to phone*, stopping the old system, upgrading, a printable checklist, troubleshooting).
- Developer notes `docs/build/appearance.md` and `docs/build/search-and-reports.md`.

### Changed
- All Markdown files brought up to date: `README.md` rewritten (the "proof of concept" text is gone; features, layout, documents index, working on it), `docs/INSTALL.md` (release steps, build tips, upgrade and service-start notes; the parish steps now live in the new guide), `docs/tech.md` (new libraries and behaviours), `docs/decisions.md` (decisions 7 to 11 and an *Open decisions* section, including the vicar's end of service), `docs/build/certificates.md` and `docs/build/parish.md` (corrected), and `web/README.md` (project-specific instead of the Vite template).

## [1.4.2] - 2026-12-21

### Changed
- **Tables, cards and tiles are less transparent** for readability: the shared glass surface is about 80% opaque in light mode (was 55%) and 74% in dark mode (was 55%); tiles, action buttons and header pills are about 90% opaque in light mode; hovered table rows are stronger.
- **Light mode text is now pure black** (`#000000`, was a dark purple-grey `rgb(29, 27, 46)`) for stronger contrast. Secondary (grey) text and dark mode are unchanged.

## [1.4.1] - 2026-12-21

### Fixed
- **The service could fail to start right after an install or upgrade** (Windows: "service did not respond in time", 30-second limit). Found when upgrading an installed 1.3.0 to 1.4.0: the installer finished but the service stayed stopped; starting it by hand worked. Causes and fixes:
  - The database update ran *before* the program connected to Windows' service manager, so a slow first start used up the 30 seconds. It now runs as soon as the service has connected (the web server still waits for it, so no request sees an old database).
  - The program is now precompiled (ReadyToRun), so it starts faster.
  - The installer now waits for the service and **retries starting it up to three times**, and if it still does not start it says how to start it by hand (`Start-Service Matricula`) and that no records were lost.

## [1.4.0] - 2026-12-21

### Added
- **Reports page redesigned.** Glass tiles with icons for families, members, religious members, deceased and transfers; a tile for each of the nine registers with a size bar and "without a date" warnings; a highlighted date-range selector (All time, This year, Last year, This month, or your own dates).
- **Charts on Reports:** sacraments by year for the last 10 years (hover for numbers, click a name to hide or show it), members by age group (ring chart) and a gender split. Drawn by the app itself (no chart library). New endpoint `GET /api/reports/insights`.
- `CHANGELOG.md` (this file).

### Changed
- **Dashboard:** *Quick Actions* is now in the middle column and *Recent Sacramental Registrations* on the right.

## [1.3.0] - 2026-12-21

### Added
- **Issue Certificate page:** choose any of the 18 certificates, find the person or family (searches the name and house only, paged), then issue. The dashboard action opens it, with a soft glow; the Certificate Center links to it.
- **Certificate page:** *Save PDF*, *Share…* and **Send to phone**. Send to phone shows a QR code; a phone on the same Wi-Fi downloads the PDF from the parish PC (held in memory, valid 10 minutes, one download plus a 90-second retry window, no internet). Needs the installer's *office network* option and the PC's Wi-Fi set to *Private* in Windows (see `docs/PARISH-INSTALLATION-GUIDE.md`).
- **Download list** (CSV for Excel) on the Certificates page, following the current search and type.
- **Church-season look:** Advent, Gaudete, Christmas, Lent, Holy Week, Good Friday, Easter and Pentecost change the colours, add gentle ornaments, Advent candles and a greeting; choose Automatic, Off or preview any season; greeting fonts (Script, Handwritten, Classic, Plain). Colour themes and grayscale. Dark mode is unchanged.
- **Registers** and **Reports** pages with the old system's names and counts.
- **Family tree** for each family (head, spouse, children, grandchildren and their spouses).
- **Print family list by ward** with user-chosen columns, blank columns to write in, and CSV download.
- Delete on every module, refused with a reason while other records still use the record.
- Roles renamed to **Vicar**, **Parish Secretary** and **Trustee (view only)**.
- Ward feast days (with suggested dates) on the calendar.

### Changed
- **Search in every list:** each word typed must match, in any order; entries matching by their own name are listed first; `%` and `_` are ordinary characters. Applies to the registers, families, certificate log and activity log.
- A new register entry fills in the member's empty dates and details (never overwrites); reprinted old certificates keep their original number.

### Fixed
- Header buttons no longer wrap onto two lines; "Print family list" no longer hides behind "New ward".
- Registration signs you in; Sign out returns to the sign-in page.

## [1.2.1] and earlier

- **1.2.x:** family tree; colour themes and grayscale; button sizes.
- **1.1.0:** the product was renamed from *ParishNext* to **Matricula** (program, service, data folder `C:\ProgramData\Matricula`); installing over ParishNext keeps the data and leaves the old folder as a backup.
- **1.0.x:** the first complete rebuild of the old PARISH INFO system as a per-parish install: families, members, nine registers, 18 certificate types, calendar, accounts, backups, import of the old `parish.sl3`, installer and desktop icon, background animation.

[Unreleased]: https://github.com/Josephalexantony-aot/Matricula-Parish-Register/compare/main...HEAD
