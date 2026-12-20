# Informations, Activities, Administration, Accounts, Attachments, Calendar

Developer note for the area described in `docs/legacy/03-info-activities-admin-accounts.md`.

## Files
| What | File |
|---|---|
| Entities | `api/Data/Entities.Info.cs`, `api/Data/Entities.Attachments.cs` (`Attachment` + `DbSet`) |
| Modules | `api/Modules/Catalog.{Informations,Activities,Administration,Accounts}.cs` |
| Import | `api/Import/LegacyImporter.Info.cs` (all helpers are prefixed `Info…` / `InfoPhoto…`) |
| API | `api/Endpoints/AttachmentEndpoints.cs` (`MapAttachments`), `api/Endpoints/CalendarEndpoints.cs` (`MapCalendar`) |
| Web | `web/src/components/attachments.tsx` (`<Attachments module recordId />`), `web/src/pages/Calendar.tsx` |

## Modules (key → entity, legacy table)
- **Informations (400s):** `documents` → ScannedDocument (`documents_scaned`), `classifications` → DocumentClassification, `parishEvents` → ParishEvent (`events` + `parish_events`), `diary` → DiaryEntry (`event_sequence`, plus calendar days that had a description), `chronicle`, `history`, `informations`, `news` (`parish_news`), `statistics`, `addressBook`, `guide`.
- **Activities (300s):** `churchEvents` (`church_events` + `church_functions`, field `kind`), `poduyogam`, `wardMeetings`, `meetingParticipants` (`participants`), `familyEvents`, `officialVisits`, `sundayMass`.
- **Administration (500s):** `administration` → OfficeBearer, `offices`, `letters` + `letterClasses`, `orders` + `orderClasses`, `archives` + `archiveClasses`, `hierarchy`, `tasks` (`manage_task`).
- **Accounts (600s), new simple cash book:** `collections` → CollectionReceipt, `payments` → PaymentVoucher, `wardCollections` → WardCollectionEntry (`ward_register`), `collectionTypes` (`collection_type` + campaign rows of `collections`), `expenseHeads`.
  - Receipt and voucher numbers are set automatically per Indian financial year (April–March): `2026-27/0001`, `V2026-27/0001`. There is a unique index on (FinancialYear, SerialNo). Records cannot be deleted. Mark them **Cancelled** instead, and a date cannot move into another financial year.
  - Ward register: one line per family per `period` (YYYY-MM). House, head, ward and unit are filled from the family. `balance = due − paid`.

Not built: `keywords` (a library-product index), the generic `activities` table, `projects`/`project_detail` (vendor deployment data with passwords), `confidential` (stub), the design-time tables (`data_table`, `data_fields`, `entry_forms`, `form_no`), `opr_status` (old audit log), the SQL-Ledger tables, and `trans_ac` (the table is missing in SQLite). The calendar's blank day rows are not imported because the calendar is generated now.

## Attachments
- `GET /api/attachments?module=&recordId=` returns metadata only. `GET /api/attachments/{id}` returns the file: images and PDFs open inline, other types download, and `?download=true` forces a download. `POST /api/attachments` takes multipart `module`, `recordId`, `file`, `caption` and needs the CanEdit policy. `DELETE /api/attachments/{id}` also needs CanEdit. Adding and removing files is written to the audit log.
- Upload rules:
  - Maximum 10 MB.
  - Allowed extensions: images, PDF, and office/text files. SVG and HTML are refused.
  - The content type is taken from the extension, and for images and PDFs the first bytes are checked.
  - The module key and the record must exist.
- The import reads every `<table>_photo` table. Keys `<id>.<parish_id>` are linked to the imported record: families, parishioners, wards, baptisms, every module in this area, and, by `LegacyId`, the modules of other areas listed in `InfoOtherAreaPhotoModules`.

## Calendar
`GET /api/calendar?from=yyyy-MM-dd&to=yyyy-MM-dd` (defaults: today to today+7, at most 366 days) returns
`{ from, to, days: [{ date, items: [{ kind, title, subtitle, years, module, id, link }] }] }`. Every day in the range is listed.
- `kind`: `event` | `birthday` | `wedding` | `death` | `ordination` | `profession`.
- Birthdays and weddings come from active parishioners. Spouses in the same family are shown once, as a couple.
- Death, ordination and profession anniversaries come from any module whose entity has `DateOfDeath`/`DeathDate`, `DateOfOrdination`, or `DateOfProfession` (`DateOnly?`).
- Events are records of parishEvents, churchEvents, poduyogam, wardMeetings, familyEvents, officialVisits, diary and tasks that fall in the range.
- 29 February anniversaries show on 28 February in non-leap years.
