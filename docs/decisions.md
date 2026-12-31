# Design decisions

Decisions on questions the old system left open, and later choices made while building (20–22 Dec 2026). Each one says what the system does and why,
so it can be revisited with parish staff.

## 1. Register entries update the member record — fill gaps, never overwrite

**What:** when a *new* register entry is linked to a member, the member's record is completed from it, in the same
save, and the change appears in the activity log and in a message on screen:

| Register | Member fields filled (only if empty) |
|---|---|
| Baptism | Baptism date |
| Holy Communion | First Holy Communion date |
| Confirmation | Confirmation date |
| Marriage | Marriage date, "married", spouse's name — for both bride and groom if linked |
| Death | Status → Deceased; death details (date, cause, funeral, register no.) |

Never: overwriting a value that is already there, changes when an existing entry is edited, or moving people between
families (e.g. the bride into the groom's family) — that stays a deliberate edit.

**Why:** the old system did none of this, so members stayed "alive" after a death entry and dates disagreed between
the directory and the registers. Filling only empty fields fixes the common case without ever destroying information.
Code: `api/Modules/MemberSync.cs`.

## 2. Reprints carry the original certificate number

**What:** a certificate imported from the old system prints the number it was originally issued with; new
certificates use the parish's running number. The certificate log shows both and can be searched by either.

**Why:** the number on a reprint must match the paper already in people's hands and any copies sent to other
parishes or offices.

## 3. Receipts and vouchers are numbered by financial year (April–March)

**What:** e.g. `2026-27/0001` for receipts, `V2026-27/0001` for payment vouchers. Receipts cannot be deleted, only
marked cancelled.

**Why:** Indian parish, diocesan and statutory accounts (audits, income tax, FCRA) run April–March; gap-free numbering
per financial year is what auditors expect.

## 4. Duplicates are reviewed by people, never merged automatically

**What:** *System → Data review* lists members with more than one entry in the same register (204 groups in the
imported data, mostly an entry plus a "Copy"). Administrators can delete the wrong entry: the deleted data is kept in
the record's history, attachments go with it, and deletion is refused if a certificate was issued from the entry.

**Why:** a register is a legal record; deciding which of two entries is right needs the physical register book.

## 5. Certificates print the ward number with the ward name

As the old system did ("6. St. Sebastian / house no.").

## 6. Deleting records — administrators only, never leaving broken links

**What:** administrators can delete records in every module (56 of 58), from the record's page. Deleting is refused,
with the reason shown, while anything still depends on the record:

- other records link to it (e.g. families in a ward, members in a family, a relation pointing to a person);
- a certificate was issued from it or for it (the certificate must stay reprintable).

The deleted data is kept in the record's history (Activity log) and its photos/documents are removed with it.
Families and members show a reminder to change the *status* for deaths and transfers — delete is for mistakes.

**Not deletable:** receipts and payment vouchers (numbered financial records — mark them *Cancelled* so the numbering
has no gaps), issued certificates (the issue log), and users (disable them, so the history still names them).

**Why:** mistakes must be correctable everywhere, but the old system's habit of deleting families and leaving
hundreds of members pointing at nothing must not return.

## 7. Search: every word must match, the person's own name comes first

**What:** in every list, each word typed must be found (in any searchable field, in any order), so "Rosamma Thomas" and
"Thomas Rosamma" find the same people. Entries matching by their **own name** (the person, the couple, the family and house)
are listed before entries that only matched through another field such as a parent's or godparent's name. `%` and `_` typed by a
user are ordinary characters. The **Issue Certificate** picker searches only the record's own name and house (plus register and
family numbers), because someone choosing whose certificate to issue wants that person, not every child whose mother has the name.
Code: `api/Modules/SearchText.cs`, `ModuleEngine.ApplySearch`.

**Why:** searching "Rosamma" in the baptism register returned 76 entries of which only 12 were for a Rosamma (the rest were children
of mothers with that name), and a two-word search found nothing. Registers still search parents' names, so a child can be found by
their mother's name; those matches simply come last.

## 8. Access levels are named after parish roles

**What:** the stored values stay `Admin`, `Clerk` and `Viewer`; the screens show **Vicar**, **Parish Secretary** and
**Trustee (view only)**, each with a "who it is for" line (`web/src/roles.ts`). The level is about what someone may do, not their
title: an assistant vicar who should manage users and backups is given *Vicar* access.

**Why:** "Admin", "Clerk" and "Viewer" mean little to a parish; the new names say who should have which level.

## 9. Send to phone: local network only, in memory, short-lived

**What:** the PDF is held in the server's memory under a random 192-bit link for 10 minutes (one download plus 90 seconds for a
phone's retry), then deleted. A phone on the same Wi-Fi scans a QR code and downloads it; no internet and no third-party service
are involved. The installer's firewall rule covers **Private and Domain** networks only.

**Why:** certificates carry names, dates of birth and parents' names, often for children. A cloud link or a WhatsApp Business
integration would put them on a server outside the parish; a local, expiring, single-use link keeps them on the parish's own
network. The cost is that the PC's Wi-Fi must be *Private* in Windows (see the installation guide).

## 10. The service must connect to Windows quickly

**What:** database migrations run as a hosted service (after the program connects to Windows' service manager, before the web server
starts), the release is precompiled (ReadyToRun), and the installer retries starting the service up to three times.

**Why:** Windows allows a service 30 seconds to connect. Upgrading an installed 1.3.0 to 1.4.0 left the service stopped because the
slow first start after an install (Windows scanning the new files) used that time. Measured: connection after 2–4 s instead of ~14 s.

## 11. Readability beats transparency; dark mode and printouts keep their own look

**What:** light-mode text is pure black; the shared glass surface is about 80% opaque in light mode (74% in dark); tiles and pills
about 90% in light mode. Colour themes, grayscale and the church-season look apply to light mode only; dark mode and printed
certificates are never changed by them. **One exception, by request:** the Blue sky theme also gives dark mode a night sky with stars.

**Why:** staff read names and numbers all day; contrast comes before the glass effect.

## 12. Copies are found by a tool, and removed only when an administrator confirms

**What:** *System → Data clean-up* (`api/Endpoints/CleanupEndpoints.cs`) scans the nine registers and the member list for entries that are copies of each other: identical in every field, or identical except the registration number. Large runs of exact copies (10 or more) are suggested, smaller groups are never ticked. Removing needs an administrator to type `CLEAN`; a full backup (*Before clean-up*) is taken first; one copy of each group always stays (the one a certificate or attachment depends on, else one that points at a real member, else the oldest); copies that certificates or attachments depend on, or that other records still point to, are never removed; each group is written to the Activity log.

**Why:** the old system had no duplicate check and no protection against saving twice. In one parish's data a single person's records had been cloned about 2,765 times (284 members, 826 baptisms, 827 communions, 824 marriages, 14 deaths, 21 betrothals), inflating every count (members 2,292 shown, about 2,009 real) and causing 85% of the import findings. Each parish's database is different, so the importer stays faithful (it never drops anything) and the clean-up is a separate, reviewed step. A register is a legal record, so nothing is merged or deleted without a person agreeing to it, and there is always a way back.

**Not done by the tool:** entries that differ in any other field (such as a baptism entered twice with a different godparent) stay for a person to decide; the existing *Data review* lists members with more than one entry in a register.

## 13. The application is called CDMS; internal names stay

**What:** the official name is **CDMS** (Centralized Data Management System, Diocese of Kothamangalam), **Parish Info**. Everything people see uses it. The program file (`CDMS.exe`), the Windows service name (`Matricula`), the data folder (`C:\ProgramData\CDMS`), the database (`matricula.db`) and the code namespace keep the working name.

**Why:** "Matricula" was a working name chosen during development; the official name must not be shared with another name. Renaming the service and moving every parish's data folder again (as when ParishNext became Matricula) would risk the records for no visible benefit, and staff never see those names except in a few support commands (`Start-Service CDMS`). If a full internal rename is wanted later, the installer already has the pattern for it (copy the data, switch the service, remove the old program).

**Identity:** with no logo file, the name is set in text: a blue screen badge, "DIOCESE OF KOTHAMANGALAM", "CDMS", "CENTRALIZED DATA MANAGEMENT SYSTEM", "PARISH INFO" (`web/src/components/Identity.tsx`). When an official logo image exists it can replace the badge in that one component, the installer icon and the browser icon.

**Update (24 Dec 2026, version 1.7.0):** the internal names were changed too, so nothing installed carries the working name any more: `CDMS.exe`, the Windows service `CDMS`, `C:\Program Files\CDMS`, `C:\ProgramData\CDMS\cdms.db`, backups `cdms-….db`. The installer copies the records and backups of an earlier install to the new folder (renaming the backups), switches the service, and keeps the old data folder untouched as a backup.

## 14. Record completeness is a fixed list of important fields

**What:** the dashboard's *Record completeness* ring (`api/Endpoints/CompletenessEndpoints.cs`, `web/src/components/Completeness.tsx`) counts filled-in fields over current members (9 fields), current families (6) and the parish profile (8). A field counts only where it applies: Holy Communion date from age 10, confirmation date from age 14, marriage date for married members; with no birth date the age is unknown, so those two are not counted (the missing birth date already is). The overall percentage is the plain average of the three areas, so 2,000 members do not drown out the 8 profile fields. 100% means nothing on the list is missing.

**Why:** the Vicar asked for one figure that shows how well the parish records are kept. A fixed, explained list is honest and easy to act on; the card shows each field and how many entries lack it.

**Not included:** register entries, certificates, photos and anything optional (Malayalam names, house number, pious associations). The list lives in one file and can be changed there.

## 15. No sign-in; only Backups and Data clean-up need the administrator password (23 Dec 2026)

**What:** CDMS opens straight on the dashboard. There are no user accounts or access levels: everyone can look up, add, edit and
delete records, change parish settings and issue certificates. *Backups* (including restore) and *Data clean-up* sit under
**Administrator** in the menu and open only with the administrator password, for 30 idle minutes per browser. The dashboard's
**Download Backup** is open to everyone: it streams a fresh copy of the database and keeps nothing on disk. A forgotten
password is cleared on the PC with `CDMS.exe reset-admin-password`.

**Why:** the parish asked for it: one office PC, a few trusted people, and sign-ins got in the way. Restore and clean-up can
replace or remove many records at once, so they stay behind a password. Existing installations keep working: any active
Vicar-level account's password unlocks the administrator pages, and the old accounts remain in the database unused.

**Trade-off:** the activity log no longer says *who* changed a record (only "Administrator" for the protected pages), and with
the office-network option ticked anyone on that network can change records. Tick it only on a private, password-protected network.

## Open decisions

Questions discussed but **not decided or not built**. Each needs an answer from the parish or the diocese.

| Question | Notes |
|---|---|
| **Vicar and assistant vicar: end of service** | Parish settings holds only the current names, with no history. Proposed: a list of the parish's priests (name, role — Vicar, Assistant vicar, Acting vicar / Administrator — start date, end of service date), a one-step *Change vicar* that ends one term and starts the next (dates can be set ahead), the default signer on new certificates following the dates, and a handover checklist (disable the outgoing vicar's account, create the new vicar's own account, keep two Vicar-level accounts, back up first). The existing *Administration members* module already has From/To dates and could hold the list. Past certificates already keep the signer they were issued with. |
| Reprints: original signer, or the current vicar? | Today a reprint keeps the original signer and date (a copy of what was issued). Some parishes may want a fresh extract signed by the current vicar with today's date. |
| 965 old certificates have only "Vicar" as signer | The old system recorded the capacity, not the name. If the vicars' terms are entered, reprints could show the right name for the date. |
| Rite wording | Syro-Malabar says "Vicar / Assistant Vicar"; Latin says "Parish Priest / Parochial Vicar". Labels could follow the rite chosen in settings. |
| Firewall rule and Public networks | Windows often marks a new Wi-Fi *Public*, which blocks phones. Option: also allow Public networks, limited to the local subnet (`remoteip=LocalSubnet`): works at once, a slightly looser rule. Today the installer's rule is Private/Domain only and the guide tells the parish to set the Wi-Fi to Private. |
| Age bands on Reports | Children under 13, youth 13–17 (as on the dashboard), adults 18–59 and seniors 60+. |
| Code signing | The installer is unsigned, so Windows shows an "unknown publisher" warning. A certificate would remove it for every parish. |
