# Legacy spec 03 - Informations, Activities, Administration, Accounts, Calendar

Source: reverse-engineered from the compiled CGI programs in `C:\CDMS\apache2\cgi-bin\parish_new\` (string extraction), the SPA JavaScript in `C:\CDMS\apache2\htdocs\parish_new\`, the schema files in `cgi-bin\parish_new\sql\` and `htdocs\parish_new\sql\`, a read-only snapshot of the live SQLite DB, and read-only GET requests to the running app (2026-12-20).

Conventions used below:
- "SPA" = the hash-routed single-page app `index.html` (`#administration`, `#orders`, ...), which builds SQL in the browser and sends it to the generic SQL proxy `get_json_data`.
- "CGI" = the older server-rendered pages, one C program per table (`administration_c`, `events_c`, ...), all generated from one template.
- Row counts are from the DB snapshot. "Audit" means rows in `opr_status` (the change log), which shows whether a module was used historically even if the table is empty now.
- Date storage is ISO `yyyy-mm-dd`. The UI shows and accepts `dd/mm/yyyy`. `1000-01-01` (`01/01/1000`) is the sentinel for "no date" everywhere.
- Every table except lookups has `parish_id` (always the installation's parish id, `UID`/`ID2`, here 103) as part of a composite PK `(id, parish_id)`.

---

## 0. One-screen summary

| Module | Menu (legacy `sub_menu_items`) / SPA route | Table(s) | Rows | Used? | Served by (this install) | Complexity |
|---|---|---|---|---|---|---|
| Documents (scanned) | Informations > Documents; SPA `#documents`; index tile "Documents" | `documents_scaned`, `documents_scaned_photo` | 1 / 1 | **Yes** (1 scanned JPEG, about 225 KB base64) | SPA `documents_scaned.js`; CGI `documents_scaned_c`, `documents_scaned` | Low + attachment |
| Classification | Informations > Classification; SPA `#classifications` | `classification` | 2 | **Yes** (lookup: `1.0 Records`, `1.1 Baptism`) | SPA `classification.js`; CGI `classification_c` | Low |
| Address book | Informations > Address Book | `address_book`, `_photo` | 0 | No | nothing (only XML export/import) | Low |
| Chronicle | Informations > Chronicle | `chronicle`, `_photo` | 0 | No | nothing | Low |
| Parish events / Events | Informations > Events (`parish_events`); SPA `#events` uses table `events` | `parish_events`, `events`, `events_photo` | 0 / 0 | No (but used by Calendar) | SPA `events.js`; CGI `events_c` (table `events`) | Low |
| Event sequence (diary log) | legacy "EVENT SEQUENCE" | `event_sequence`, `_photo` | 0 | No | CGI `event_sequence_c`, linked from `calendar` | Medium |
| History | Informations > History | `history`, `_photo` | 0 | No | nothing | Low |
| Informations | Informations > Informations | `informations`, `_photo` | 0 | No | SPA `informations.js`; CGI `informations_c` | Low |
| News | Informations > News | `parish_news`, `_photo` | 0 | No | upload helper `get_news_image_c` only | Low |
| Statistics | Informations > Statistics | `statistics` | 0 | No | nothing | Low |
| Guide (help) | status-bar "Guide" link on every page | `guide`, `guide_photo` | 0 | No (help texts never entered) | SPA `guide.js`; CGI `guide_c` | Low |
| Keywords | none | `keywords` | 0 | No | `xml_import_c` only | Trivial |
| Activities (generic) | Parish > Activities | `activities` | 0 | No | CGI `activities_c` | Trivial |
| Poduyogam (general body meeting) | Activities > Poduyogam | `poduyogam` | 0 | No | nothing | Low |
| Ward meetings | Activities > Ward Meetings | `ward_meetings`, `participants` | 0 / 0 | No | CGI `ward_meetings_c`, `participants_c` | Medium |
| Church events / functions | Activities > Church Events | `church_events`, `church_functions` | 0 | No | nothing | Low |
| Family events | Activities > Family Events | `family_events` | 0 | No | nothing (SPA `services.js` not loaded) | Low |
| Official visits | Activities > Official Visits | `official_visits` | 0 | No | nothing | Low |
| Sunday mass | Activities > Sunday Mass | `sunday_mass` | 0 | No | nothing | Low |
| Parish administration (office bearers) | Administration > Administration - Members; SPA `#administration` | `administration`, `_photo` | 1 | **Yes** (1 office bearer, the vicar) | SPA `administration.js`; CGI `administration_c` | Low + photo |
| Offices (lookup) | Administration > Parish Administration | `office` | 5 | **Yes** (lookup) | nothing (seeded in 2015 by an older build) | Trivial |
| Archives | Administration > Archives / Classification | `archive`, `archive_class`, `_photo` | 0 | No | nothing | Low |
| Letters | Administration > Letters / Letter classification | `letter`, `letter_photo` (+ `letter_classification` in PG dump only) | 0 | No | nothing | Medium (print) |
| Orders | Administration > Orders / Order classification; SPA `#orders` | `orders`, `order_class`, `_photo` | 0 | No | SPA `orders.js` | Low |
| Hierarchy | legacy "HIERARCHY" | `hierarchy`, `_photo` | 0 | No | nothing | Low |
| Manage task | legacy "MANAGE TASK" | `manage_task` | 0 | No | nothing (`task_list` link is a 404) | Low |
| Projects | legacy | `projects`, `project_detail` | 0 / 1 | Seed row only | nothing | Not needed |
| Confidential | none | `confidential` (only `id`) | 0 | No | nothing | Stub |
| Collections | Accounts > Collections | `collections`, `collect`, `collection_type`, `collections_photo` | 0 | No | nothing | Medium |
| Monthly collection register | legacy "MONTHLY COLLECTION REGISTER" | `ward_register` | 0 | No | nothing | Medium |
| Parish accounts report | Accounts > Parish Accounts | `acc_report` (+ `acc_trans`, `chart` in PG dump) | table missing in SQLite | No | nothing (index links to `../parish_accounts/index`, which is 404) | High if built |
| Voucher entry | none (CGI only) | `trans_ac` | **table missing** | No (page shows "Error 6") | CGI `trans_ac_c` | Medium |
| Invoice / Customer / Vendor | legacy | `invoice`, `customer`, `vendor` | 0 / 1 / 1 | Seed rows (2013) only | nothing | Not needed |
| Calendar / diary | SPA `#calendar_diary`; CGI `calendar` | `calendar` | **1,509** | **Yes** (day rows only, all with empty description) | SPA `calendar_diary.js`, `parish_today.js`; CGI `calendar` | Medium |
| Parish Today (anniversaries) | SPA `#parish_today` | `calendar` + people tables | - | **Yes** | SPA `parish_today.js` | Medium |
| Data form (census sheet) | Data Entry > Parishioner Data entry | `data_form` | 338 | **Yes** (one-off census import, see section 7) | SPA `data_form.js`; CGI `data_form_c`, `family_data_entry_c` | High (65 columns) |
| Generator metadata | none | `data_table`, `data_fields`, `entry_forms`, `form_no` | 0 | No | `entry_forms_c` (CRUD only) | Not needed |

The main finding: **apart from Calendar/Parish Today, Documents, Classification, Administration and Offices, nothing in this area holds data.** The legacy menu tables point at about 40 `<table>_list` / `<table>_list.php` pages. **None of them exists in this install** (HTTP 404). They come from an older PHP/PostgreSQL edition of the product. The SQLite tables were carried over from that edition's schema dump (`sql/parish_table.sql`, `sql/design_tables.sql`) but never got screens.

---

## 1. Architecture: how screens are made (the "generic engine")

There is **no runtime metadata-driven form engine**. The tables that look like one (`data_table`, `data_fields`, `entry_forms`, `form_no`, `design_tables.sql`) are empty design-time tables of the author's code generator (C-COM "cfp"/"sp" templates by the vendor). Every screen is code **generated per table from one template**, in two generations:

### 1.1 Generation A - server-rendered CGI (`<table>_c`)
One C program per table, all built from the same template (the same HTML and strings appear in each binary). URL: `/cgi-bin/parish_new/<table>_c?action=...`. Parameters and actions:

| action | Method | Behaviour |
|---|---|---|
| *(none)* / `list` | GET | Search form: `category` (column select, built from the field-label array), `txt`, `sel` / `sel_rule` (preset filters, see below), `no_of_rows` (default 20), `nm` (offset), output format radio `xml=no|text|yes|csv|rtf|hpdf|ps|sql|pdf`, links "Advanced search" and "Add New record". |
| `search` | GET | `SELECT count(*) FROM t a WHERE 1=1 <where>` then `SELECT <cols> FROM t a WHERE 1=1 <where> <order> LIMIT n OFFSET nm`. A header bar shows `Selections=<count>`, a "+" link (`add_new` with the `sel` value preset), First/Back/Next/Last paging, and sortable column headers (`&sort=<col>`). Each row's number links to `?id=<id>,<parish_id>&action=edit`. |
| `list_adv` | GET | Advanced search: one row per column, `cond_<col>` (`=`, `>`, `<`, "Between (from-to)"; for bool columns Yes/No; for text "Starts with"/"Contains") plus `txt_<col>`. Sort select and ASC/DESC. |
| `add_new` | GET | Empty entry form (fields in table order). |
| `insert` | POST | `INSERT INTO t (...) VALUES (...)`, audit row, then `Location: ./<prog>?action=inserted&id=..&parish_id=..`. |
| `inserted` | GET | "INSERTED" banner with links "New Entry", "Edit", "Select Image / Document" (`get_image_c?id=<id>.<parish_id>&table=<t>_photo`). |
| `edit` | GET | Filled form with UPDATE and DELETE buttons, the attached image/file preview, and a link `?action=xmld&id=..&xml=yes` (single-record XML). |
| `update` / `delete` | POST | `UPDATE t SET ... WHERE id='%s'` or `DELETE FROM t WHERE id='%s' AND parish_id='%s'`, plus `DELETE FROM t_photo WHERE id=...`. |
| `delete_selections` | POST | Bulk delete of checked rows (participants, events, guide, trans_ac). |
| `view` | GET | Read-only record view. |

Text search rule: `txt` matches by **starts-with**, `lower(col) LIKE lower('txt%')`. A leading space or `%` makes it **contains** (help text: "Add space or % in front of word for wide search"). Dates are compared with `julianday()` / `BETWEEN date_from AND date_to`.

`sel` / `sel_rule` are per-table preset filters, generated from one or two "selection columns":
administration: `former_member`; documents_scaned: `classification`; ward_meetings: `ward_no` + `active`; participants: `meeting_id`; event_sequence: `event_id` (labelled WARD NO); guide: `ref_name`; trans_ac: `accno` + `receipt`.

Output formats come from the same template for every table: HTML, plain text (fixed width), XML with an embedded XSL stylesheet (`<?xml-stylesheet href="#stylesheet"?>`, `<t_entry>` elements), CSV, RTF ("DOC", images embedded as `\pict\jpegblip`), PDF via libharu (`hpdf`), LaTeX longtable, PostScript, and "Json".
The status bar on every page has: Home | Guide (`guide_c?action=search&sel=<program>`) | New-record | Entries (`opr_status_c?action=search&date_from=<today>`) | Text | Csv | PDF | DOC | Pdf | Json | XML | LINK (QR code of the URL) | Import.

Form widget types (template `input()` in C and `common.js`):

| code | widget |
|---|---|
| 0 | hidden |
| 1 | Yes/No select (bool) |
| 2 | Yes/No radio |
| 7 | numeric text (`class=num`) |
| 8 | parish id (hidden on edit, set to UID) |
| 10 | date picker `dd/mm/yyyy` |
| 30 | upper-case text |
| 70 | text |
| 71 | text auto-capitalised (Title Case) |
| 72 | read-only text |
| 77 | password |
| 100 | textarea (3 rows) |
| 777 | textarea with AES encrypt/decrypt (CryptoJS) password box |

The CGI side also has `tel` inputs, datalist autocompletes (`SELECT DISTINCT name FROM %s WHERE lower(name) LIKE lower('%%%s%%') LIMIT 20`) and `<select>` lists.

### 1.2 Generation B - SPA modules (`htdocs/parish_new/<module>.js`)
Also generated (function markers `sp1`..`sp32`). Each module declares:
```js
var administration_keys=["id","parish_id","title","name","from_date",...];     // columns
var administration_typ =["int","int","varchar(100)","varchar(100)","date",...]; // SQL types
var administration_titl=["Id","Parish id","Title","Name","From date",...];      // labels
var administration_j   ={"id":"A","parish_id":"B","title":"C",...};             // JSON key letters
```
plus `<m>_view(edit)` (the form: one `input(label, field, widgetCode, value)` per column), `_new`, `_insert`, `_edit`, `_update`, `_delete`, `_search`, `_rows` (list row), `_colms` (record card), and exporters `_pdfview` (pdfmake), `_xmlview`, `_rtfview`, `_txtview`, `_latexview`, `_csvview`, `_jsonview`, `_jsonviewzip`.

Data access is a **generic SQL proxy**: `GET /cgi-bin/parish_new/get_json_data?action=sql_qry&qry=<base64url(SQL)>&table=<t>`. It returns rows as JSON objects keyed `A, B, C ...` in column order, comma-separated without the outer brackets. Example: `{"A":"1.1","B":"Baptism","C":""}\n,{"A":"1.0","B":"Records","C":"A"}`.
Other actions:
- `do_sql_count` (scalar; used for `count(*)` and `max(id)`)
- `do_sql_str`
- `do_sql` (POST, executes any SQL; used for writes and image saves)
- `list_js`, `list_min` (dump a table as JSON)

Writes are wrapped as `BEGIN TRANSACTION; <stmt>; INSERT INTO opr_status VALUES (<rand>, <cookie user>, <today>, <record id>, <table>, 'insert'|'update'|'delete', '', <time>); COMMIT TRANSACTION;`.
**The rebuild must not copy this design.** The browser can run any SQL. Replace it with a typed REST API per resource.

SPA search bar (same for all modules): free text + column select + match type:
- 1 Start with
- 2 Contain (default)
- 3 Between (start,end)
- 4 Greater than
- 5 Equal
- 6 Less than
- 7 In
- 8 Not in
- 9 Not equal

There is an optional second condition with AND/OR, a date-range filter (`date_from` / `date_to`, defaults vary: `01/01/1000` or `01/01/2000` to today), rows per page (20) and offset. Rows are numbered. The number opens edit, and the first column opens the detail card.

New-record id in the SPA: `randno()` = `floor(random()*7e12)+50000` (random, not sequential). The CGI side uses `max(id)+1`.
Permissions in the SPA: `passcheck(level)` (1 = view, 2 = insert/update, 4 = delete). It only compares cookie `ccom_pass` with `PASSWORD` in `project.js`, which is empty here, so there is no protection.

### 1.3 What the rebuild should reproduce
A small **declarative resource definition** per table (columns, type, label, widget, list columns, default sort, preset filters, photo yes/no) driving a generic list page (search + column filter + match type + date range + paging + sort + export CSV/PDF/print) and a generic form page. That is effectively what the legacy generator produced at build time. The field metadata in this document (sections 2-6) is the content for those definitions.

---

## 2. Attachments and photos (applies to every `<table>_photo`)

- **Storage: inside the database, as base64 text.** Each table that has photos has a twin table `<table>_photo(id varchar(50) PK, image TEXT, doc_type varchar(50))`. `event_sequence_photo` also has `description varchar(200)`. `events_photo`, `family_tomb_register_photo` and `pub_index_photo` declare `id INT`. `image` holds the raw file as base64 (no data-URL prefix; the sample starts `/9j/` = JPEG). `doc_type` holds a MIME type: `image/jpeg`, `image/png`, `application/pdf`, `audio/mp3`, `video/mp4`, `video/3gp`, `text/html`, `application/doc`, or `file:<name>` for "non-image file" uploads.
- **One attachment per record.** The key is the parent's `id` and `parish_id` joined by a dot, e.g. `99.103`. The code is inconsistent: some CGI links use `id,parish_id` (comma) and `documents_scaned_c` / `guide_c` use the bare `id`. Only the dot form exists in data. The rebuild should use a proper FK plus a file store.
- **Upload (CGI)** `get_image_c?id=<key>&table=<t>_photo[&type=n]`: multipart POST `filex`, or a URL in `link` that is fetched server-side with libcurl. Option "Resize JPG" (checked) to `size` px using libjpeg (`gd_resize`). Then `UPDATE t SET image=..,doc_type=.. WHERE id=..` or `INSERT INTO t (id,image,doc_type)`. Delete: `get_image_c?action=delete&table=..&id=..`. `get_news_image_c` is a copy for news that writes column `photo` (which does not exist in `parish_news_photo`, so it is broken).
- **Upload (SPA)** `save_photo(table, key, size)`: the file is read in the browser, optionally down-scaled on a canvas to max W/H (default 300 px, or 200), and sent as `INSERT INTO <t>_photo (id,image,doc_type) VALUES ('<key>','<base64>','image/jpeg')` via POST `do_sql`. There is no upsert: the old image must be deleted first ("Delete image" link: `DELETE FROM <t>_photo WHERE id='<key>'`). Bugs: `informations.js`, `classification.js` and `calendar_diary.js` call `save_photo("informations_photo_<id>")` and similar, with the wrong table name and no key.
- **Serving**: `document?table=<t>_photo&id=<key>` runs `SELECT doc_type, image FROM <t> WHERE id='<key>'`, base64-decodes and streams it with `Content-Type: <doc_type>`. PDF, MP4, 3GP and MP3 are sent as attachments (`document.pdf` and so on). Pages show `<img class=photo src='document?...'>` for images and "View file / Audio file / Video file / Document / File" links otherwise.
- Tables with a `_photo` twin in this area: address_book, administration, archive, chronicle, collections, documents_scaned, event_sequence, events, guide, hierarchy, history, informations, letter, orders, parish_events, parish_news.

---

## 3. INFORMATIONS

### 3.1 Documents (scanned documents) - USED
Purpose: index of scanned parish documents (pages of old register books, letters). Each record points to a classification and a book/page and has one scanned file attached.

| Column | Type | Label | Notes |
|---|---|---|---|
| id | int4 | Id | PK with parish_id; random in the SPA |
| parish_id | int | Parish id | = UID |
| classification | varchar(150) | Classification | stores a **classification.id code** such as `1.1` (no FK; free text in the form, widget 70) |
| title | varchar(200) | Title | |
| description | text | Description | textarea |
| book_no | int4 | Book no | numeric |
| book_page | int4 | Book page | numeric |

- Form order: classification, title, description, book_no, book_page, then the "Select image/file" action after save.
- List (SPA): Classification, Title; default sort `classification`; date filter not applicable.
- List (CGI): Classification, Title, Book no, "View file" link. Preset filter `sel` = classification, so "+" opens a new record with that classification.
- SQL: `SELECT id, parish_id, classification, title, description, book_no, book_page FROM documents_scaned a WHERE 1=1 <where> ORDER BY classification LIMIT 20 OFFSET n`.
- Data: 1 record (classification `1.1`, book 1, page 1, empty title) with a JPEG scan. The live server has a second record without a scan.
- Rebuild: show the classification title, not the code; allow multiple pages per document; store files outside the DB.

### 3.2 Classification - USED (lookup)
| Column | Type | Label | Notes |
|---|---|---|---|
| id | float8 | Id | hierarchical decimal code, user-entered: `1.0` group, `1.1` child |
| title | varchar(200) | Title | |
| class_group | varchar(150) | Class group | free text; `A` on the group row |

Values: `1.0 Records (A)`, `1.1 Baptism`. Used by Documents (`classification`) and by the Calendar diary (`event_sequence.seq_class` is displayed via `SELECT title FROM classification WHERE id='%s'`). List sorted by `id`. In the SPA it sits under Activities > "Classifications".

### 3.3 Informations - not used
General notices or information pages.

| Column | Type | Label |
|---|---|---|
| id | int | Id |
| parish_id | int | Parish id |
| title | varchar(150) | Title |
| description | text | Description |
| sort_order | int4 | Sort order |
| entry_date | date | Entry date (default today) |
| notes | text | Notes |

- PK is `id` only.
- CGI list: Entry date, Title, sorted by title.
- Photo: `informations_photo`.

### 3.4 Events (`events`, SPA `#events`, CGI `events_c`) - not used, but feeds the Calendar
| Column | Type | Label | Notes |
|---|---|---|---|
| id | int4 | Id | |
| parish_id | int4 | Parish id | |
| start_date | date | Start date | default today |
| title | varchar(200) | Title | |
| event_class | varchar(100) | Event class | free text |
| notes | text | Notes | |
| waiting | bool | Waiting | Yes/No; meaning "pending / not yet done" |

- List: Start date, Title, Event class; sort `start_date`; date range default 01/01/2000 to today.
- The Calendar diary lists events per day: `SELECT title, id FROM events WHERE start_date='<day>' LIMIT 200`, with a "+" link to `events_new(<day>)`.
- `parish_events` has an identical structure. It is the legacy menu's "EVENTS" target and has no screen.

### 3.5 Event sequence (calendar diary log) - not used
Child log entries of a day or event. The CGI relabels several columns:

| Column | Type | CGI label | Meaning |
|---|---|---|---|
| id | int4 | Id | |
| parish_id | int4 | | |
| title | varchar(200) | Title | |
| seq_date | date | Date | diary date |
| seq_time | time | Time | |
| seq_class | varchar(100) | Class | classification.id |
| event_id | int4 | **Ward no** | reused as ward number (preset filter `sel`) |
| seq_category | varchar(50) | **Family No** | family id |
| category_id | varchar(50) | **Member Id** | parishioner id |
| waiting | bool | Waiting | pending flag |
| notes | text | Notes | |

- List: Date, Title. Photo: `event_sequence_photo` (with caption).
- Created from the calendar via `event_sequence_c?action=add_new&seq_date=<day>` ("New log").

### 3.6 Guide (context help) - not used
Help pages. Every CGI page links `guide_c?action=search&sel=<program_name>`, which filters `ref_name = <program>`.

| Column | Type | Label |
|---|---|---|
| id | int | Id |
| title | varchar(500) | Title |
| sub_title | varchar(300) | Sub title |
| content | text | Content |
| ref_name | varchar(100) | Ref name (program or screen key) |
| ser_no | varchar(100) | Ser no |
| chapter | varchar(200) | Chapter |
| project | varchar(100) | Project |

- List shows the title in bold with content below, sorted by title.
- The LaTeX export makes a manual with a table of contents and embeds `guide_photo` images.

### 3.7 Tables without screens (reproduce only if wanted)
| Table | Columns (type) | Intended use |
|---|---|---|
| address_book | id varchar(50), name, house_name, address text, place, phone, mob_phone, classification varchar(100), email, last_update date, date_of_birth date, notes | contacts directory (+photo) |
| chronicle | id, parish_id, title varchar(250), description text, event_date date, entry_date date, notes varchar(200) | parish chronicle / diary of notable happenings (+photo) |
| history | id varchar(30), parish_id, title varchar(150), description text, sort_order varchar(50), entry_date, malayalam text, notes | parish history chapters, bilingual (+photo) |
| parish_news | id, parish_id, event_date date, title, description text, notes | news items (+photo) |
| statistics | id, parish_id, class varchar(150), title, year int4, total_no int4, notes, entry_date | yearly statistic figures (for example number of baptisms per year) |
| keywords | key_word varchar(100), artl_no varchar(50), type int; PK all three | search keyword index (from the library product); unused |

---

## 4. ACTIVITIES

In the SPA, the "Activities" tile page only links to Events, Classifications and Institutions. In the CGI, `activities_c` manages the generic `activities(id, title varchar(300), description text)` table. The specific activity tables below have **no screens**. They share one shape: `(id, parish_id)` PK, a date, title varchar(150), description text, notes text.

| Table | Extra columns | Purpose |
|---|---|---|
| poduyogam | meeting_date date, no_of_participants int, decisions text | parish general body ("Pothuyogam") meetings and decisions |
| ward_meetings | meeting_date date, ward_no int, **active** (bool; present in the binary, missing in the SQLite schema, so inserts from `ward_meetings_c` fail) | family-unit (ward) meetings |
| participants | member_id int, family_id int, meeting_id int | attendance of a ward meeting |
| church_events | event_date | church events |
| church_functions | event_date | church functions |
| family_events | event_date, family_name varchar(200) | family events (house blessing and similar) |
| official_visits | visit_date, visitors_name varchar(250) | visits by bishop or officials |
| sunday_mass | date_sunday date, ministers varchar(200), total_collection float | Sunday mass log with collection amount |

Ward meetings flow (CGI):
- List columns: Ward no, Meeting date, Title. Preset filters `sel` = ward_no, `sel_rule` = active.
- Each row links "Families" (`family_c?action=search&sel=<ward_no>`) and "Participants" (`participants_c?action=search&sel=<meeting_id>`).

Participants list:
- Columns: Family name and Name, resolved with `SELECT family_name FROM family WHERE id='%s'` and `SELECT name FROM parishioner WHERE id='%s'`.
- Check-all / uncheck-all checkboxes and a "DELETE SELECTIONS" button.
- Add: `participants_c?action=add_new&meeting_id=<id>`.

---

## 5. ADMINISTRATION

### 5.1 Parish administration / office bearers (`administration`) - USED
| Column | Type | Label | Widget | Notes |
|---|---|---|---|---|
| id | int | Id | | PK (id only) |
| parish_id | int | Parish id | | |
| title | varchar(100) | Title | text | honorific, e.g. `Rev. Fr.` |
| name | varchar(100) | Name | text | |
| from_date | date | From date | date, default today | start of tenure |
| to_date | varchar(50) | To date | text | **free text**, e.g. "till date" |
| phone_no | varchar(100) | Phone no | text | |
| sort_order | int4 | Sort order | num | display order |
| address | text | Address | textarea | |
| entry_date | date | Entry date | date, default today | |
| reg_id | int4 | Reg id | num | link to parishioner/religious_member id (unused, 0) |
| former_member | bool | Former member | Yes/No | past office holders; CGI preset filter `sel` |
| office_name | varchar(100) | Office name | text | values from `office` (not enforced) |
| notes | text | Notes | textarea | |

- Lists:
  - SPA: Title, Name, From date, To date, Phone no; sorted by title.
  - CGI: Title, Office name, Name, Phone no.
- Photo: `administration_photo`. "Select image" appears after save, keyed `<id>.<UID>`.
- Data: 1 row (office "Vicar", from 2015-05-20).
- SPA heading "Administration" (`parish_admin.js` is an unused older copy headed "Parish Administration").

### 5.2 Offices (`office`) - USED (lookup)
`office(id int4, parish_id int, office_name varchar(200), preference varchar(50))`, PK (id, parish_id).
Values: Vicar, Kaikaran (trustee), Sacristian, Parish Council Members, Office Staff. `preference` is empty (intended sort order). Use it as the option list for `administration.office_name`, ordered by id or preference.

### 5.3 Orders (`orders`, SPA `#orders`) - not used
| Column | Type | Label |
|---|---|---|
| id | int4 | Id |
| parish_id | int | Parish id |
| order_no | varchar(50) | Order no |
| title | varchar(200) | Title |
| class | varchar(100) | Class (order_class.id) |
| order_date | date | Order date |
| subject | varchar(50) | Subject |
| order_by | varchar(100) | Order by (issuing authority) |
| special_no | varchar(50) | Special no |
| notes | varchar(200) | Notes |
| content | text | Content |

- List: Order no, Special no, Title, Subject (also Order date); sorted by order_no.
- Photo: `orders_photo` (scan of the circular or order).
- Lookup `order_class(id varchar(50), name varchar(100), description varchar(200))` is empty.

### 5.4 Archives - no screen
`archive(id, parish_id, title, class varchar(100) -> archive_class.id, archive_date date, subject varchar(50), prepared_by varchar(100), year int4, notes varchar(200), content text)` plus `archive_photo`.
Lookup `archive_class(id, name, description)` is empty.

### 5.5 Letters - no screen
`letter` columns, in order:
1. id, parish_id
2. myref, yourref
3. letter_date
4. subject, sender, reply_by
5. from_address, to_address
6. opening, content, closing
7. telephone, email, encl
8. signature, location
9. class (letter_classification.id)
10. Flags (bool): received, send, logo (print letterhead or emblem), confidential, malayalam (print in Malayalam font)
11. notes

Plus `letter_photo`. `letter_classification(id varchar(150), description)` exists only in the PostgreSQL dump. Intended flow: an inward/outward letter register plus a printable letter on letterhead (see `printing_setup`: emblum, letter_pad, vertical_space, margin, border, landscape, pdf, font).

### 5.6 Other administration tables (no screens, empty)
| Table | Columns | Note |
|---|---|---|
| hierarchy | id, title, description, sort_order, entry_date (+feast_month, feast_day, birth_day in PG/XML) | church hierarchy (Pope, Bishop and so on) with feast days |
| manage_task | id, task_date, task_time, preference int, description varchar(200), notes, class, done, suspend, active (bool), login_by | to-do list; the calendar links `task_list?sel_rule=<day>` (404) |
| projects / project_detail | install metadata (directory, database_name, passwords, backup_directory, ...) | vendor deployment info; **do not migrate** (holds password fields; the 1 row is a vendor template) |
| confidential | id | stub |

---

## 6. CALENDAR, DIARY and PARISH TODAY - USED

`calendar(id int, day date PK, description text, holiday int)` has 1,509 rows from 2013-05-02 to 2027-01-01, in blocks: 2013 (244), 2014 (122), 2020 (215), 2024 (225), 2025 (345), 2026 (357). Every row has an empty description, a NULL id and an empty holiday.

**How rows are created:** "Add days to calendar" (CGI `calendar?action=add_new`, SPA `parish_today_insert`) takes **From Day** and **No of days** and inserts one blank row per day:
```sql
INSERT INTO calendar (day,description,holiday)
VALUES ((SELECT strftime('%Y-%m-%d', julianday('<from>')+<i>)), '', '')   -- i = 0..n-1
```
(audit: 928 `calendar insert` entries since 2024). Days must exist as rows before the diary or Parish Today can show them. **The rebuild should generate days virtually** and store only days that have a description or holiday flag.

**Calendar diary** (SPA `#calendar_diary`; CGI `calendar`):
- List of days in a date range (defaults to today), sorted by day. Each row shows the date (`MMM Do YYYY ddd`, today in bold) and the description.
- Under "EVENTS :" it shows the `events` with `start_date = day`, each linking to the event, plus a "+" to add an event on that day.
- The CGI version also lists `event_sequence` logs for the day (`SELECT ... FROM event_sequence a WHERE a.seq_date='%s'`, class shown via the classification title) with a "New log" link.
- Edit: description (textarea) and holiday (Yes/No). Update and delete use `day` as the key: `UPDATE calendar SET day=..,description=..,holiday=.. WHERE day='..'`.
- The CGI also has a full-text search over `event_search` (an FTS table `MATCH '%s'`) that does not exist in the DB.

**Parish Today** (SPA `#parish_today`, index button) uses the calendar day rows as the backbone. For each day in range it shows the day and description plus anniversaries matched on month/day (`strftime('%m')` / `strftime('%d')`), or on a whole month if a month filter is set:
- **Birth Days**: `parishioner JOIN family` on `date_of_birth`, shows name, family name and phone.
- **Wedding Anniversary**: `marriage_register.date_of_marriage` (bridegroom/bride names, house name) and `parishioner.marriage_date`.
- **Ordination Anniversary**: `religious_member.date_of_ordination` (name, congregation).
- **Profession Anniversary**: `religious_member.date_of_profession`.
- **Death Anniversary**: `death_register.date_of_death` (civil name, house name).

Sentinel dates `1000-01-01` are excluded. Each query is limited to 900 rows. Export to PDF/RTF/CSV prints the day plus the anniversary lists, which works as a daily mass-intention or prayer list. This is the most useful feature in this area and should be rebuilt as a server-side "anniversaries for date or range" query that needs no calendar rows.

---

## 7. `data_form` (census data-entry sheet) - USED, 338 rows

Not a form engine. It is a flat 65-column member sheet (Data Entry > "Parishioner Data entry", `data_form_c`; "Family data entry", `family_data_entry_c` with `data_entry_xml.h`) used to transcribe a paper family-census form. Each row is one person with `family_id`. The family-level fields go to `family`.

Columns:
- Identity and contact: name, name_malayalam, female, family_position, sort_order, phone_no, mob_no, e_mail, blood_group, education, occupation, place
- Baptism: baptismal_name, baptism_reg_no, name_father, name_mother, name_wife, date_of_birth, place_of_birth, date_of_baptism, baptised_at, godfather/godmother_details, baptised_by
- Confirmation: confirmation_reg_no, confirmation_date, place_of_confirmation, minister, conf_godfather/godmother
- Marriage: married, marriage_reg_no, marriage_date, spouse_name, spouse_baptism_name, spouse_baptism_date, spouse_house_name, spouse_diocese, spouse_parish, spouse_name_of_father/mother, spouse_date_of_birth, blessed_by, place_of_marriage, witness_1/2
- Religious life: religious_details, religious_name, religious_study, congregation, date_of_ordination, date_of_profession, holy_eucharist_details
- Status and flags: status, family_head, represent_family, special_attention, married_and_reside, parish_duties, death_details, annual_confession, notes

All 338 rows were inserted through the SPA (audit `data_form insert` = 338). It is a staging table whose content overlaps `parishioner` and the sacrament registers, so treat it as **migration input** (covered with the parishioner area), not as a live module.

---

## 8. ACCOUNTS (detailed)

**Reality in this install:** there is **no working accounts module**.
- The CGI index links "Accounts" to `../parish_accounts/index`, a separate product that is not installed (404).
- `next_menu` links `accounts` (404).
- The legacy menu's "Parish Accounts" points to `acc_report_list` (404).
- `trans_ac_c` exists but its table `trans_ac` does not ("Error 6").
- All accounting tables are empty except vendor-template seed rows (`customer` 1, `vendor` 1, both dated 2013-05-02).
- The schema family (chart, gl, ar, ap, acc_trans, invoice, parts, customer, vendor, defaults with inventory/income/expense accno) is copied from **SQL-Ledger**. No ledger logic, totals, balances or receipt numbering exists in any binary (no `sum(`, `balance` or number-sequence code was found).

So the accounts below are the **intended data model**, and the logic is a recommendation for the rebuild.

### 8.1 Collections (parish levies / subscriptions per family)
- `collection_type(id int4, id2 int, name varchar(100), entry_date date, notes varchar(200))`, PK (id, id2). A kind of collection (for example annual subscription, festival, building fund). `id2` plays the role of parish_id in the SQL-Ledger-style tables.
- `collections(id, parish_id, title varchar(150), description text, notes text)` (+`collections_photo`). A collection drive or campaign.
- `collect(id, id2, collection_id int, family_id int, ward_no int, received bool, received_date date, amount float, notes varchar(200))`, PK (id, id2), **UNIQUE (family_id, collection_id, id2)**. One due/receipt line per family per campaign. `ward_no` is copied for ward-wise totals.

Intended logic: open a campaign, generate one `collect` row per active family (by ward), record the amount and `received=1` / `received_date` when paid.
Reports:
- ward-wise totals: `SUM(amount) GROUP BY ward_no WHERE received`
- pending families: `received=0`
- per-family history

### 8.2 Monthly collection register (`ward_register`)
`ward_register` columns:
- id PK
- house_name varchar(150), head_of_family varchar(150)
- amount float (amount due for the period)
- amount_paid float, date_paid date
- book_no int, book_page_no int (paper receipt book reference)
- family_id int, ward_no int, unit_no int
- entry_date date, notes text

The `family` table carries the matching `ledger_page_no` and `athmasthithi_book` / `athmasthithi_page`.

Intended logic (inferred): a register sheet per ward/unit listing every family (house name, head) with monthly dues and payments.
- Balance = `amount - amount_paid`.
- Totals per ward/unit/month.
- Receipt reference = book_no / book_page_no, written by hand: **no automatic receipt numbering exists**.

The table has no month column. The period must be derived from `date_paid` / `entry_date`. The rebuild should add an explicit `period` (YYYY-MM) and a generated receipt number.

### 8.3 Voucher entry (`trans_ac_c`, table missing)
Fields:
- id, id2
- voucher_no varchar
- trans_date date
- receipt (flag string; preset filter `sel_rule`, meaning receipt vs payment)
- accno int (account number; preset filter `sel`)
- amount float
- description

List: Voucher no, Trans date, Accno, Amount. Date-range filter. No totals.
This is a single-entry cash book: one line per voucher against one account.

### 8.4 Ledger tables (PostgreSQL dump only; not in SQLite)
- `chart(id, id2, accno int, description varchar(1000), balance float, type varchar(100), gifi int, category varchar(100), link varchar(200), sort int)` (the XML exporter also references `group_head`, `cash_or_bank`)
- `acc_trans(trans_id, accno, amount, transdate, id2)`
- `gl(id, source, comment, transdate, ac_des, id2)`
- `ar` / `ap` (invoice headers: invnumber, transdate, customer/vendor, amount, netamount, paid, datepaid, duedate, ...)
- `invoice` lines (parts_id, qty, sellprice, discount, unit, income/expense/inventory accno)
- `acc_report(id, parish_id, account_no, ledger_folio, date_from, date_to, title, qty, weight, payment, receipt)`: a stored report line (income and expenditure per account and folio for a period)
- `fixed_deposit(bank_name, ac_no, deposit_date, due_date, deposit_amount, maturity_amount, interest_rate, closed, ...)`
- `months(name, code, seq, year)`

### 8.5 Recommendation for the rebuild
If accounts are in scope, build a simple **parish cash book** rather than port SQL-Ledger:
- Chart of accounts (head, income/expense, cash/bank).
- Vouchers (receipt/payment) with auto-numbered receipt and voucher numbers per financial year (April-March in India).
- Family subscriptions (`collect`/`ward_register` merged into "family dues" with period, due, paid, receipt no).
- Reports: day book, ledger per head with running balance, monthly ward-wise collection register, and an income and expenditure statement for a period (the `acc_report` shape: account_no, ledger_folio, receipt, payment).

`sunday_mass.total_collection` can feed a "Sunday collection" receipt head.

---

## 9. Cross-cutting behaviour to keep or replace

- **Audit log** `opr_status(id, opr_id, entry_date, call_no, form_no, type, rec_data, comment)`:
  - CGI writes `type='<table>.entry|.edit|.delete'`, `rec_data` as `$$field=value` lines and `comment='Edited at <time> from <ip>'`.
  - SPA writes `form_no=<table>` (into an int column), `call_no=<record id>`, `type='insert|update|delete'`, `opr_id=<login cookie>`.
  - Area entries seen: office.entry 5, administration.entry 1, classification.entry 2, documents_scaned.entry 1 (all 2015), calendar insert 928, data_form insert 338.
  - Keep an audit trail in the rebuild (who, when, entity, id, action, before/after).
- **Exports**: every list offers CSV, PDF, RTF/DOC, XML, text and JSON. The rebuild needs at least CSV + PDF/print for every list.
- **XML sync**: `xml_data_c` can export every table listed in this document as `<document><t_entry>...` XML (with sync counters `sync_no_set` / `sync_no_value`), and `xml_import_c` can import it. These are used for server sync and upgrade. Keep a JSON/CSV backup-export instead.
- **QR codes**: each page offers a QR of its URL (`netaddr?action=qrcode_display`), and forms have an Android "QRC SCAN" hook (`Android.qrcode(...)`) for the mobile WebView build. Optional.

---

## 10. Open questions

1. Accounts: is a cash book / collections module wanted at all? Nothing in the legacy app works or holds data, and the "Accounts" link points to a separate `parish_accounts` product that is not installed. Is that product, or its data, available elsewhere?
2. Calendar: are the 1,509 blank day rows meaningful (they were only created to make Parish Today work)? Proposal: drop them and keep only days with a description or holiday.
3. Should `event_sequence` (diary logs with ward, family and member) and `events` be merged into one "parish diary / events" entity?
4. Documents: one file per record in the legacy app. Is multi-page or multi-file needed? Which classification tree should be seeded (only `Records > Baptism` exists)?
5. `administration.to_date` is free text and `office_name` is free text. Should they become a date plus an "is current" flag, and an FK to `office`?
6. Which empty modules (letters, orders, archives, chronicle, history, news, statistics, address book, the activity tables) should be built in phase 1 and which dropped? None has ever held data in this parish (audit log confirms).
7. `data_form` (338 rows): confirm it is a one-time census staging table to be reconciled into `parishioner` and the registers, and not a live screen.
8. Guide/help: should the rebuild provide context help per screen (the legacy `guide` table keyed by program name is empty)?
9. Photos and files are base64 in SQLite today (only 1 real scan in this area). Confirm moving to file storage with a metadata table.
10. `ward_meetings.active` exists in the program but not in the DB. Was the DB ever upgraded (`update.sql`)? Other parishes' databases may differ, so check before migrating.
