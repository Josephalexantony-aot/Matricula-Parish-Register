# Changelog

All notable changes to CDMS Parish Info (formerly called Matricula during development) are listed here, newest first.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow `MAJOR.MINOR.PATCH`.
**Keep this file up to date:** add a line under *Unreleased* with every change, and move it under a new version heading when the installer is built.

## [Unreleased]

## [1.8.0] - 2026-12-24

### Changed
- **Marriage Register: Groom / Bride confirmation date** are now calendar fields on the entry and can be corrected in the editor; Forms D and E print them, and fall back to the member's record when they are empty (so existing marriages print as before). A marriage started from a member's page fills the date from the member.
- **Register editor: signature and date** — an *Issue* section (date of issue, signed by Vicar / Asst. Vicar, and the name) drives the certificate's foot, so the vicar's name can be changed there; *Save & issue* carries it into the Issue window. Clicking the signature on the certificate finds it.
- **Aalmasthithi certificate:** in its Issue window the family details now show on the right and update the certificate as they are corrected (they were read from a separate copy before).
- **Administrator pages lock themselves:** after unlocking Backups or Data clean-up with the password, going to any other page locks them again straight away.
- **Dashboard parish ID** is now a clear chip ("PARISH ID 103") in a plain upright font, instead of small thin italics.
- **Certificate views** (new / edit register entry and the Issue window): the grey behind the certificate is now a soft wash of the colour theme's accent (deeper towards the bottom, darker in dark mode), with a frosted toolbar and an accent-tinted shadow under the sheet; the certificate itself stays white.
- **Register editor:** every detail the certificate prints is now on the right and can be filled in, also on a new entry — the baptism's *Parish*, the confirmation's *Godfather / Godmother* and the betrothal's *Remarks* were left out before because they are hidden on the plain new form.
- **No free-text dates left:** the Baptism Register's *Confirmation date* and *Holy communion date*, and a convent member's *To* date, are now calendar dates (DD-MM-YYYY) like every other date. Old text is carried over automatically at start-up (on the dev data 1,443 dates; 3 entries that were not dates, such as "/undefined/undefined", are left empty) and the original text stays in the database. The baptism certificate prints the confirmation date from the new field; a baptism started from a member's page fills both dates from the member.
- **Register entries are now entered on the certificate:** New and Edit for Baptism, Holy Communion, Confirmation, Betrothal, Marriage, Death and Transfer show the register's certificate on the left, drawn live as you type, and all the entry's fields on the right. Clicking a line on the certificate finds its field; fields the certificate prints are marked. Registers with several certificates (betrothal, marriage) have a picker, and two-sided ones a Groom/Bride switch. **Save** keeps the entry; **Save & issue** saves it and goes straight to issuing the certificate. Family Tomb (no certificate) keeps the plain form.
- **Parish settings:** the page asks for **Parish ID** (shown when the old system had one, otherwise empty to fill in), **Church name**, **Parish** (was *Place*), diocese, phone, **Email** and address. *Parish name*, *Forane*, *Rite*, *Vicar* and *Assistant vicar* are no longer on the page: their saved values are kept and certificates print as before; the parish name now follows *Parish* (or the church name) automatically. *Parish* or *Church name* is needed to save. Reports' completeness and Needs attention follow the same fields.
- **Dashboard:** the parish ID is shown at the end of the church-and-parish line ("· ID 103"), smaller and muted; nothing when no ID is set.
- **Issue certificate** (Certificate Center): the certificates are in two groups, **Sacraments** (baptism, Holy Communion, confirmation, the betrothal and marriage forms) and **Other certificates** (death, transfer, Aalmasthithi, eligibility to be godparent, conduct, parishioner, community, application for the marriage preparation course); the birth certificate is no longer offered there. Choosing a certificate scrolls down to finding the person, and **Issue** opens the same window as on the member page: the certificate as it prints, the details it prints to correct, then save and issue.
- **Issuing goes straight to printing:** *Issue* / *Save & issue* in the certificate window issues the certificate and opens its print page directly — the separate dialog (date, signed by, received by) is gone. Its choices are in the window's **Issue** section: date of issue (today by default), *Signed by* (Vicar / Asst. Vicar) and the name printed above it (from Parish settings, editable), and Groom / Bride for the two-sided certificates. The same window is now used from the family page and the register entries too. On the certificate the name and the word *Vicar* under it are left-aligned within the signature block.
- **Nothing stops a certificate:** missing parish details only show a warning; the certificate is still issued and printed.
- **Print page toolbar:** a clean bar pinned to the top — *Back* (to where the certificate was issued from) and the certificate's name, number and person on the left; *Send to phone*, *Share*, *Save PDF* and **Print** on the right.
- **Sidebar:** *Dashboard* is now **Home** (house icon); *Families* has a several-houses icon.
- **Members:** *Name in Malayalam* is gone from the member form, the member page and the search (values already entered stay in the database). On *New member* and on *Edit*, an empty **Phone No.** is filled in from the family's phone number (also when the family is chosen or changed); a number typed in is never replaced.
- **Dashboard heading layout:** the logo sits at the left (8rem in from the left, 3rem down) with the text 6rem to its right, every line starting at the same left edge. The other layout, *Logo on top* (text centred below), can be chosen under the colour-theme button → **Dashboard heading**; the choice is remembered on that computer.
- **Dashboard heading text:** the gold line and the *Diocese of Kothamangalam* line are gone; the parish name is a little smaller, in an elegant italic serif (Cormorant Garamond italic, bundled) with a deep-navy-to-royal-blue sheen.
- **Today's celebration tiles** have a soft blue-white glow (white edge, light-blue halo, a little stronger under the mouse) instead of a gold or blue one. Their icons and text are orange for birthdays and green for wedding anniversaries.
- **Issue Certificate** button removed from the top right of the dashboard (certificates are issued from the member's page and the Certificate Center). **Download Backup** in the top bar now has its look: the blue gradient and the icon circle with light waves spreading from it.

### Removed
- **Photos & documents** section removed everywhere it still appeared (member pages and every register/module record page). Files attached earlier stay in the database.
- **Birth Certificate** can no longer be issued from anywhere (member pages, Issue Certificate, baptism entries). Birth certificates issued earlier, or imported from the old system, still list in the Certificate Center and reprint.

### Added
- **Collapsible sidebar:** click the logo at the top of the sidebar to shrink it to icons only (names show as tooltips; a menu group's icon opens the full menu at that group); click the logo again to expand. Remembered on that computer.
- **Animations switch** in the colour-theme menu (palette button): switched off, every animation stops at once — the opening logo animation, the glow and rings behind the dashboard logo, the drifting glows, clouds, mist and stars, the floating celebration tiles, the waves on *Download Backup* and the glowing cross — and the page stays still (the same still layouts as Windows' "reduce motion"). Remembered on that computer; on by default, so the opening animation still plays when CDMS is first opened.
- **Opening animation:** when CDMS is opened in a browser tab, a soft glow grows into the shield, *CDMS* appears on it (in the logo's style: white-silver letters, navy outline, gold edge) and blue-and-gold ribbons sweep in and wrap tight round it, with the lettering always in front and fully readable — on white (about 3.6 seconds, played once; its edges fade to white, so no border shows); the last frame holds a moment, then fades into the dashboard. Shown at a modest size (about 60 % of the screen height) so the picture stays clear; full-colour animated WebP, cropped round the shield. A click skips it; it does not play again on refreshes in that tab, on certificate print pages or with Windows' "reduce motion".
- **Parish Today filters and printed list:** one compact panel holds *Parish today / Month*, the dates (*From* – *To*, a month button JAN … DEC, *This week*, *This year*, *Upcoming 10*) and the kinds (birthday, wedding anniversary, death anniversary, ordination, profession); whatever is selected shows in one colour (the theme's accent). **Print list** prints a plain table — date, name, house, phone and what they celebrate ("Birthday · 45 years") — under the parish name and the period, not a picture of the screen; the *Phone* switch leaves the phone column out.

## [1.7.0] - 2026-12-24

### Added
- **Needs attention** page (dashboard tile *Needs Attention*, and *System → Needs attention*): what in the parish's own records can be put right, worked out afresh from the live data each time, so it works the same in every parish and a fixed item disappears at once. Grouped by kind, each with a count and a one-line explanation: same name twice in a family; same name and date of birth in two families; dates in the wrong order (a sacrament before birth, Communion or confirmation before baptism, marriage before age 14, birth in the future); recorded in the Death Register but still listed as living; member not in any family; dates to add (date of birth, baptism, Holy Communion from age 10, confirmation from age 14, marriage date of married members); gender or parents' names missing; families with no head marked, two heads, no ward, no current members or a family number used twice; missing parish details. Open a group to see the members or families, each with a **Fix** button that opens the right form (and comes back after saving); a search box finds a name across the list. The tile counts these instead of the old import findings (the import report is still under *System*).
- *Today's celebration tiles* are smaller (narrower, slimmer, smaller icon and text) and in the dashboard's navy-and-gold palette: muted gold for birthdays, navy-blue for wedding anniversaries.
- **Today's celebrations** on the dashboard, under the logo and names: a tile for each of today's birthdays and wedding anniversaries (name, "25th birthday" / "10th wedding anniversary", the house). With five or more the tiles drift slowly across (pausing under the mouse); fewer float gently in place. Click a tile to open the member. At most 40 tiles; hidden when there is nothing today; still with Windows' "reduce motion".
- **Certificates on the member page:** a table of every certificate that can be issued to the member: the member certificates (Godparent, Conduct, Parishioner, Community, Marriage preparation course) and those of the registers the member has an entry in (Baptism, Birth, Holy Communion, Confirmation, Betrothal forms, Marriage forms, Death). For each it shows when it was last issued (click to reprint) and an **Issue** button. Issue opens the certificate exactly as it will print (zoomable), with **only the details that this certificate prints** beside it, taken from the record it is printed from (the register entry, or the member) — worked out from the certificate's own layout, so each certificate shows its own set (e.g. 9 for a birth certificate, 5 for a conduct certificate). **Clicking a line on the certificate highlights that detail on the right** and puts the cursor in it. Corrections update the certificate as you type; **Save & issue** saves them in that record, then opens the issue dialog (date, signed by, received by), and the certificate opens on the print screen (print, save PDF, share, send to phone). In marriage and betrothal certificates the member is the groom or the bride automatically. This replaces the *Issue certificate* button and the *Certificates issued* list on the member page.
- **New member form with registers** (the old system's *+R* / "New Entry with Registers"), used for both *Add member* on a family page and *New member* on the Members page. Besides every member field it has sections for **Baptism**, **Confirmation**, **First Holy Communion**, **Marriage** and **Priest / religious**, each with that register's own details (registration No., book/page, place, minister, godparents, witnesses, the spouse's details…). Fill in what is known and leave the rest blank. Each section's switch *Add to the … Register* is on by default: a section with anything filled in (its date or a register detail) becomes an entry in that register, while empty sections are skipped and a switched-off section keeps its date on the member only. Entries are linked to the new member, with the names, parents, dates, family and house name copied from the member (a registration No. is given automatically when left empty). In the marriage entry the member is the groom or the bride by gender. Everything is saved together: if anything is wrong, nothing is saved and the problem is shown on the field.
  - *Add member* on a family page also fills in the family's phone number in *Phone No.*
  - Not on this form (still on *Edit member*): name in Malayalam, head of family, represents family, parish duties, death details.
- **New member field: Divorced** (Yes/No), next to the spouse's name; also a filter. It starts empty for everyone: the old system's ambiguous "Divorced / Married and reside" flag is kept separately as *Married & residing here*. (Database: one new column `Parishioners.IsDivorced`, added automatically when the program starts.)
- **Download Backup** button in the top bar, where the date used to be (for everyone): downloads a fresh copy of all the records, taken at that moment, as `CDMS-backup-<date>-<time>.db`. Nothing is left in the backups folder. Restore it under *Administrator → Backups → Restore from file…*.
- **`Matricula.exe reset-admin-password`**: clears a forgotten administrator password on the parish PC (PowerShell as administrator). No records are touched; the next visit to Backups or Data clean-up asks for a new password.

### Changed
- **Everything installed is now called CDMS:** the program file `CDMS.exe`, the Windows service `CDMS`, `C:\Program Files\CDMS`, the records in `C:\ProgramData\CDMS\cdms.db` and backups named `cdms-….db`. **Upgrading** from an earlier version copies the records and backups to the new folder (the backups renamed), switches the service (keeping office-network access if it was on) and removes the old program only after the copy succeeded; if the copy fails nothing changes and the old version keeps running. The old data folder is kept untouched as a backup.
- **The installer shows the CDMS logo:** the setup file's icon, a logo panel on the welcome and finish pages and a small logo on every page; the Start-menu and desktop shortcuts, the Apps list and the program file use the logo too.
- The colour theme and the print-list layout are remembered under new names: anyone who had changed them picks them once more.
- **New family** button on the Families page: a pop-up with the same form as *Edit family* (same sections and fields). If the Athmasthithi No. is left empty, the next free number is used. After saving, the new family's page opens so members can be added. When the page shows one ward (opened from *Wards → Families*, or a ward chosen in the filter), that ward is filled in.
- **Family form slimmed down:** removed *Family name in Malayalam*, *Father of family head*, *Mother of family head*, *Place*, *Residing from*, *Date of separation*, *Ward unit No.*, *Land in possession*, *Nature of house*, *House ownership*, *Christian category*, *Cultivation*, *Subscribed publications* and *Ledger page No.* from the form and the family page. Values already entered stay in the database untouched (saving a family does not clear them). *Place* is no longer counted in the dashboard's record-completeness card. The **Aalmasthithi** and **Transfer** certificates no longer print the family name in Malayalam, *Head person's Father*, *Head person's Mother*, *Place* or *Residing From, and Date*.
- **Member page:** the important details (family, relation, gender, date of birth, baptismal name, parents, spouse, baptism, phone numbers, status) are shown first; **Show more** opens the rest. When the member was opened from the Members list, the path at the top reads *Members › name* (and leads back to the list with its search); from a family it stays *Families › family › name*.
- **Calendar is now called Parish Today** (sidebar, page title, dashboard link and the bell's button).
- **Sidebar:** under *CDMS* it now reads **Diocese of Kothamangalam** instead of *PARISH INFO*.
- **Religious members** is now in the sidebar right under *Members* (it was inside the *Parish* group). On a member's page, a priest, sister or brother has a gold **Religious member** badge (with their category) and a softly glowing cross next to the name.
- **Members list:** the member's name is now the first column (in bold) and the family the second, as plain text (the family name only, without the head's name in brackets) instead of a link — click the row to open the member. *Date of birth* is no longer a column. A new **Living** column after *Relation to head* shows a small green dot for living members and a grey dot for those who have died; its sort arrow puts living members first (ascending) or the deceased first (descending), each in name order.
- *Family position (relation to head)* is now labelled **Relation to head** (list, form and member page).
- **Record completeness** moved from the dashboard to **Reports**. Checked against the database: every member figure matches an independent count. *Head of family* is now counted from the member marked as head (445 of 469 families in the test data, where the typed head's name suggested nearly all), and old placeholder dates (before 1800) count as missing, as on the certificates.
- **Every clickable table** (all register lists, Families, family members, certificates…) now highlights the row under the mouse the same way: an accent-coloured tint with a bar on the left and a hand pointer. Tables whose rows cannot be opened are unchanged.
- **Family page:** the *Sacraments & registers* panel and the *Photos and documents* section are removed (each member's registers are on the member's page). The *Members* table no longer has the *Baptism*, *Holy Communion*, *Confirmation*, *Marriage* or *Baptism record* columns; names are no longer underlined, and the row under the mouse is clearly highlighted (accent tint with a bar on the left) — click anywhere on it to open the member. Photos and documents already attached stay in the database.
- **New field on families: Ration card category (APL / BPL)**, a drop-down under *Family details*; it can also be used as a filter. (Database: one new, empty column `Families.EconomicCategory`, added automatically when the program starts.)
- **Print list** on the Families page now opens the print page with the same ward chosen (or all wards). The print page has a **Back to Families** button.
- **Families list:** the *Members* column is now a coloured drop-down ("4 Members ▾", in the colour theme's accent). Hovering it (or clicking it) lists the family's current members, head of family first, with their position; clicking a name opens that member's page.
- **Wards list:** each ward has a **Families** button at the right end; it opens *Families* showing only that ward's families (the ward filter is set, and can be changed or cleared there).
- The menu item *Families & Households* is now **Families**.
- **New ward** opens a small pop-up form (Ward No. and Ward name) instead of a full page; it closes on *Save* or *Cancel* and the list updates at once.
- **New baptism record form:** no longer shows the member link (the old system's "Reg id"), *Parish*, *From other parish* or *Vicar* (they stay on *Edit*; a baptism added from a member's page is still linked to that member). The godparent fields now ask for **parish, house name, name**, in that order.
- **New Holy Communion record form:** no longer shows the member link (the old system's "reg id" / *Parishioner*), *Family*, *Vicar* or *Celebrant* (they stay on *Edit*; an entry added from a member's page is still linked to that member and family). The old register's *Surname* already lives on as *Civil name* (both held the civil name), which the certificate prints.
- **Book No. and Page No. removed from all registers** (forms, record pages and the New member form's register sections). Values already entered stay in the database; no certificate printed them.
- **New Confirmation record form:** no longer shows *Name of godfather / godmother*, the member link ("reg id"), *Family*, *Vicar* or *From other parish* (they stay on *Edit*; an entry added from a member's page is still linked to that member and family). The New member form's Confirmation and Holy Communion sections match (no godparent, no celebrant).
- **Betrothal Register:** the dates that were free text are now real dates with the calendar: each party's **confirmation date**, the **date of banns** as three dates under one heading (**First Sunday**, **Second Sunday**, **Third Sunday**) and the **proposed marriage date**. Old entries were carried over automatically when the program starts (e.g. "13/09/2015, 20/09/2015, 27/09/2015" → the three Sundays); the old text stays in the database, and text that is not a date (one entry in the test data: "!8/01/2020") is left as it was to be corrected by hand. The betrothal certificates print the new dates. The new Betrothal form no longer shows the groom's and bride's member links (the old "male / female reg id"), *Vicar* or *Remarks* (they stay on *Edit*). (Database: six new date columns on betrothal records.)
- **New Marriage record form:** no longer shows *Celebrants*, *Vicar*, *Date of betrothal*, *From other parish* or *Conversion* (they stay on *Edit*; no marriage certificate prints them). The form never had confirmation dates: Forms D and E read them from the groom's and bride's member records.
- **Death Register:** new field **Date of baptism** (after the date of birth); a death entry started from a member's page fills it from the member. The new Death form no longer shows *From other parish*, *Vicar*, the member link ("reg id") or *Family* (they stay on *Edit*; an entry added from a member is still linked to that member and family). (Database: one new column `DeathRecord.DateOfBaptism`.)
- **Family page → Family tomb:** if the family has a tomb in the Family Tomb Register, the button shows its number ("Family tomb · No. 12") and opens that tomb; with several tombs it opens the family's tombs in the register; with none it opens the form for a new tomb with the family filled in.
- **Family Tomb Register:** the family is chosen from the list (**Family name**, now required); the separate typed *Family name* is gone from the form and is filled in from the chosen family on save (the list, search and older entries keep showing it). **Members to be buried** is now a picker: it lists the members of the chosen family (with their relation, and "deceased" where so); each member clicked is added as a chip at the top, several can be added, and a name can still be typed. It is stored as "name, name" as before, so older entries show as chips too. The new form no longer shows *Fee paid by*, *Ownership fee paid*, *Paid on* or *Burial details* (they stay on *Edit*).
- **Dates are typed and shown as DD-MM-YYYY everywhere** — every register and form, the issue-certificate dialog and the Reports date range — whatever the computer's regional setting (the browser's own date box followed Windows and could show MM/DD/YYYY). Type the digits (the dashes appear by themselves) or pick from the calendar button; a date that is not complete or not real is pointed out at once.
- **Wards:** the menu item is now *Wards* (was *Wards & Zones*). The ward form and lists no longer have *Feast day*, *Administration* or *Notes*. Values already entered stay in the database untouched (saving a ward does not clear them). With the feast day gone, ward feasts no longer appear on the calendar or the dashboard, and the feast-day suggestions on the Wards page are removed.
- **Logo:** now made from the official transparent CDMS logo file (`deploy/installer/cdms-logo.png`), for the dashboard, sidebar, administrator password screen, browser tab, shortcuts, installer and program icon.
- **Dashboard:** the *Quick Record* button is gone from the top left; *Issue Certificate* stays at the top right. The date in the top bar is replaced by *Download Backup*.
- **No sign-in:** CDMS opens straight on the dashboard. The sign-in and first-run account screens, user accounts and access levels (Vicar / Parish Secretary / Trustee), *System → Users* and *Change password* are gone; everyone can add, edit and delete records, change Parish settings and see the activity log. Existing accounts stay in the database, unused.
- **Administrator pages:** *Backups* and *Data clean-up* moved out of *System* into a new **Administrator** section of the menu, and open only with the **administrator password** (for 30 idle minutes per browser, or until **Lock now**). On an upgraded installation the Vicar's existing password opens them; on a new one the first visit sets the password. *Change password* is on the administrator bar. Five wrong tries from one computer lock it out for 5 minutes.
- The sidebar's profile box (name, sign-out) is replaced by a light/dark switch. The activity log's "User" column is now "By" (shows "Administrator" for the protected pages, "—" otherwise).
- Guides (installation guide, after-install notes, README, tech notes, decisions) updated for the above.
- **New CDMS logo everywhere:** dashboard, administrator password screen, sidebar, browser tab, Start-menu/desktop shortcuts, the Apps list, the installer and the program file itself. `deploy/installer/make-icon.py` now makes all icons from `deploy/installer/cdms-logo.png`.
- **Sidebar:** *CDMS* is in the same deep navy as the dashboard's full name, and *Diocese of Kothamangalam* under it in the same slate as the dashboard's diocese line. The dashboard logo is a little larger, and the space between today's celebration tiles and the cards below is smaller.
- **Dashboard masthead text** restyled: *CENTRALIZED DATA MANAGEMENT SYSTEM* smaller, in wide-set deep navy capitals; a short gold rule under it; the diocese in muted slate capitals; the parish name in navy serif (no longer rose).
- **Dashboard logo:** a soft blue-and-gold glow breathes slowly behind it, and thin rings ripple outward from behind it, one after another (still with Windows' "reduce motion"; not printed).
- **Dashboard masthead:** a larger logo on the left; on the right "CENTRALIZED DATA MANAGEMENT SYSTEM", then the diocese, then the parish name and place (from Parish settings). The two big buttons now sit in a row above it.

### Removed
- **Transfer register from the Registers page:** a transfer is made from each family's page (*Transfer family*). The register itself, its entries and the transfer certificate are unchanged.
- **Christian Initiation register** (no longer needed): gone from the Registers page, the menu, Reports, the dashboard and the member/family register lists. Its table and any entries already in it stay in the database, untouched.
- **Church-season texts:** the seasonal greeting on the dashboard ("Blessed Advent — the Lord is near" etc.), the greeting-font choice, the church-calendar code behind them and the five fonts that were bundled only for the greetings.

### Fixed
- **Dark mode did not reach the sidebar and top bar** (and some dashboard tiles): they read the theme's mode, which stayed "light" with the colour-variable theme. The theme is now recalculated when light/dark changes.

## [1.6.0] - 2026-12-23

### Added
- **Record completeness** card at the bottom of the dashboard: a percentage ring showing how much of the important information is filled in. It checks nine member fields (gender, date of birth, father's and mother's names, family, baptism, Holy Communion, confirmation and marriage dates), six family fields (ward, head, place, address, phone, family number) and eight parish-profile fields. A date is only expected where it applies (Communion from age 10, confirmation from age 14, marriage for married members). Click an area to see each field with how many are missing. The overall figure is the average of the three areas; 100% means nothing important is missing.

### Changed
- **Colour themes cut down to three:** Sunset, Blue sky and Ocean. Champagne, Rose, Forest and the church-season colour looks are gone, along with the "Seasonal look" dropdown and the decorations switch. Anyone who had another theme saved is moved to Blue sky.
- **Sunset and Ocean** now have drifting white mist behind the glass (light mode only, still with "reduce motion", never printed), in place of the old seasonal ornaments.
- The dashboard's seasonal greeting stays and follows today's church season automatically; the greeting-font choice is kept.

- **One date format everywhere: dd-mm-yyyy** (e.g. 13-01-1953), and times as dd-mm-yyyy hh:mm in 24-hour time. This covers the top bar, calendar headings, dashboard lists, audit/history/backup/user logs, the import report and the printed headers on reports, family lists and family trees. Certificates keep their own wording (13 Jan 1953), and file names keep yyyy-mm-dd so they sort properly.

### Removed
- The church-season banner (e.g. "Annunciation (Subara) · Week 4 of 4") from the top bar.

### Fixed
- **Flickering between dark and light** after switching themes. The Material theme was following the Windows/browser colour setting instead of the app's light/dark switch (MUI's default `colorSchemeSelector: 'media'`), so the two fought each other. The switch is now the single source of truth.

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
