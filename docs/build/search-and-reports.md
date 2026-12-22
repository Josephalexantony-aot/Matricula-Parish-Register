# Search and Reports

## Search (every list)
Code: `api/Modules/SearchText.cs`, `api/Modules/ModuleEngine.cs` (`ApplySearch`, `NameMatchRank`, `OwnNameKeys`), `api/Endpoints/ParishEndpoints.cs` (families), `CertificateEndpoints.cs`, `SystemEndpoints.cs` (activity log).

* **Words:** the text is split into words (at most six). Each word must match in **some** searchable field (OR across fields), and all words must match (AND), so word order does not matter.
  Numbers also match integer fields exactly (register or family numbers, certificate numbers).
* **Safe patterns:** `%` and `_` are escaped, so they are ordinary characters (`LIKE … ESCAPE '\'`).
* **Ranking:** when a search is typed and no sort is chosen, rows whose **own name** matches every word come first (rank 0), then rows matched through another field (rank 1), each in the normal order.
  Which fields hold the record's own name is listed per register in `SearchText.OwnNameFields` (for registers whose title is worked out rather than stored: baptism name, civil name, house name…).
  Without an entry, the title and subtitle fields are used.
* **Name-only mode:** `GET /api/m/{module}?q=…&nameOnly=true` searches only the own-name fields, `registrationNo` and numeric fields. The Issue Certificate page uses it.
* **Lookup** (`/api/m/{module}/lookup`, used by the global search box) ranks the same way, so the person comes before relatives.
* Families (`/api/families`) match the family name, Malayalam name, head, place, number or a member's name; families whose own name, head or place matches rank first.

## Reports page (`web/src/pages/Reports.tsx`)
* `GET /api/reports/summary?from&to`: counts of families, members, transfers, religious members and every register. Register counts use each register's own date (`DefaultSort`)
  and a range; entries with no date count only when no range is given, and are reported as *without a date*. Dates before 1800 are not valid dates here.
* `GET /api/reports/insights?years=10`: for the charts. Sacraments per year (baptisms, confirmations, communions, marriages, deaths, by each register's own date, so undated entries are not in it);
  active members by age group (children under 13, youth 13–17, adults 18–59, seniors 60+, age not recorded) and by gender.
* Charts (`web/src/components/charts.tsx`): `LineChart` (SVG lines with soft areas, hover tooltip listing every series, series can be hidden) and `Donut` (ring with the total in the middle). No chart library.
* The page: people tiles, a date-range bar (presets and From/To, applying to the register tiles only), a tile per register (size bar, amber "without a date"), the yearly chart, the age ring and a gender bar.
  Every tile opens its list. **Print report** prints the numbers as a plain table (the app is hidden while printing).
* The old system's report skipped register entries with blank or garbled dates, so some numbers are higher here (for example Holy Communions 2,591 against 2,190); see the installation guide.

## Dashboard (`web/src/pages/Dashboard.tsx`)
Top row: four counts. Bottom row, left to right: **Ward Population & Families** (the eight largest wards), **Quick Actions** and upcoming events, **Recent Sacramental Registrations**.
*Issue Certificate* has a slow golden glow (`issue-glow`, off when animations are off).
