# 01 - Parish Core: families, members, wards and related groups

Functional spec reverse-engineered from the legacy "PARISH INFO" application (C-COM Software, author Sajan P Jose, builds 2019-2020).
Sources: SPA JavaScript in `apache2/htdocs/parish_new/*.js`, strings extracted from the CGI binaries in `apache2/cgi-bin/parish_new/*_c`, schema files `cgi-bin/parish_new/sql/*.sql`, and a read-only snapshot of the live SQLite DB (parish_id 103).
No personal data is reproduced here; only counts and lookup values.

## 0. Summary

| # | Module (legacy program) | Table(s) | Rows | Used? | Complexity | Notes |
|---|---|---|---|---|---|---|
| 1 | Families (`#family`, `family_c`) | `family`, `family_photo` | 483 / 0 | **Yes - core** | High | Athmasthithi (family register) record; members list; transfer; certificates; athmasthithi report |
| 2 | Members / Parishioners (`#parishioner`, `parishioner_c`) | `parishioner`, `parishioner_photo` | 2606 / 1 | **Yes - core** | High | Status (current/transfer/deceased), register sync, certificates, birthday lists |
| 3 | Member entry with registers (`#data_form_new`, `data_form_c`) | `data_form` (+ writes `parishioner`, 4 registers, `religious_member`) | 338 | **Yes** | High | One-shot wizard that creates member + sacrament register rows |
| 4 | Parish wards (`#parish_ward`, `parish_ward_c`) | `parish_ward`, `parish_ward_photo` | 24 / - | **Yes** | Low | Ward list with family counts |
| 5 | Ward units (`ward_unit_c`) | `ward_unit` | 0 | No | Low | Sub-division of a ward; `family.ward_unit` filled on 1 row |
| 6 | Religious members (`#religious_member`, `religious_member_c`) | `religious_member`, `religious_member_photo` | 40 / - | **Yes** | Low-Med | Priests/sisters from the parish, linked to `parishioner` |
| 7 | Institutions (`#institutions`, `institutions_c`) | `institutions`, `institutions_photo`; `institution_members` | 0; 0 | No (screen exists) | Low | Reached from Activities page |
| 8 | Pious organizations | `pious_organizations`, `pious_org_member` | 1 / 9 | Lightly | Low | No UI in current build (only generic XML import); legacy PHP menus |
| 9 | Family groups / group members (`family_groups_c`, `group_members_c`) | `family_groups`, `group_members` | 0 / 0 | No | Low | **Binary and DB schema disagree** (see 9) |
| 10 | Parishioner feast days (`parishioner_feast_c`) + "Parish Today" birthdays | `parishioner`, `family`, `parish_ward`, `ward_unit`, `religious_member` | - | Yes (Parish Today) | Low | Birthday / wedding / ordination anniversaries by month/day |
| 11 | Removed families / removed members | `removed_family`, `removed_parishioner` | 0 / 0 | No | Low | Archive tables; nothing writes them except XML import |
| 12 | Person relations | `per_relations` | 0 | No | Low | relative_id/personal_id/relation_type |
| 13 | Parishioner events | `parishioner_events` | 0 | No | Low | event per member (`reg_id`) |
| 14 | Sunday school staff / students | `sunday_school_staff`, `sunday_school_students` (+ photos) | 0 / 0 | No | Low | Legacy PHP menus only |
| 15 | Convent members | `convent_member` (+photo) | 0 | No | Low | Legacy PHP menu only |
| 16 | Parish details / parish / forane | `parish` (0), `parish_details` (**table missing**), `forane` (0) | 0 | No (config in `project.js`) | Low | Parish identity actually comes from `project.js` constants |
| 17 | Family data entry (staging) (`family_data_entry_c`) | `family_data_entry` (**table missing**) | - | No | Low | Remote/offline staging, "Import to main database" |
| 18 | Family register (`family_register`) | `family_register` | 0 | No | Low | Alternative family register (book/page) |
| 19 | Monthly collection register | `ward_register` | 0 | No | Low | Per-family dues per ward/unit (listed for FK completeness) |

Key facts for the rebuild:
- **Two UIs exist.** The current UI is a hash-routed single-page app (`index.html` + one JS file per module) that builds SQL strings in the browser and sends them (base64) to a generic CGI `get_json_data` (`action=sql_qry | do_sql | do_sql_count`). The older UI is server-rendered CGI (`family_c`, `parishioner_c`, ...). Both write the same tables. The SPA is what users see today; the CGI programs reveal the same SQL plus some extra features (bulk status change, advanced search, PDF "Athmasthithi print view", birthday filters).
- **No referential integrity and no cascades.** 315 members (14 distinct family ids) point to families that no longer exist.
- **Status is a free-text column, set by hand.** Nothing (death register, transfer register) changes `family.status` or `parishioner.status` automatically.

---

## 1. Cross-cutting conventions (apply to every module below)

### 1.1 Identity and keys
| Item | Legacy behaviour | Rebuild guidance |
|---|---|---|
| Primary key | `(id, parish_id)` composite in schema; SPA generates `id = Math.floor(random()*7e12)+50000` (`randno()`); CGI generates `select max(id)+1`. Old rows have small ints, new rows 13-digit random ints. | Use surrogate keys; keep `legacy_id` (bigint) for migration. All FK columns must be bigint. |
| `parish_id` | Constant from `project.js` (`UID = ID2 = "103"`). Every row in this DB = 103. | Multi-tenant column or single-tenant config. |
| `db_new_id()` | SPA calls `SELECT max(id) FROM <table>` and writes max+1 into the hidden `id` input, then immediately overwrites with `randno()`. Effectively unused. | Ignore. |
| Number fields entered by user | `family_no` ("Athmasthithi No"), `athmasthithi_book/page`, `sort_order`: typed manually, **no auto-allocation, no uniqueness check** (5 duplicated family_no values in data incl. two 0s). | Offer "next free number" suggestion + uniqueness warning (not hard error, legacy data has dups). |

### 1.2 Dates
- UI format `dd/mm/yyyy` (bootstrap datepicker). Stored in SQLite as text `yyyy-mm-dd` (`norm_date()`); read back via `strftime('%d/%m/%Y', col)`.
- "No date" sentinel: `1000-01-01` (UI `01/01/1000`, constant `DDAY`). New-record forms pre-fill all dates with `01/01/1000`; display code blanks it. Rebuild: use NULL, migrate `1000-01-01` -> NULL.
- `family.date_of_separation` and `family.residing_from` are free text (varchar), not dates.

### 1.3 Text encoding quirks
- Apostrophes are stored as the literal string `#39;` (`json_cvt()` replaces `'` with `#39;`; also `#34;` `#38;` `#60;` `#62;` `#92;`). Example values in data: `Brother#39;s Daughter`. Migration must decode these entities.
- Free-text values have trailing spaces and case variants (`Daughter ` vs `Daughter`, `Sister In Law` vs `Sister in Law`).
- Any `notes` field rendered with input type 777 has a client-side **"Password for Encrypting/Decrypting"** box: user can AES-encrypt the notes text in the browser (CryptoJS) before saving. Encrypted notes are stored as ciphertext. Rebuild: either drop or keep as "private note"; migration must leave ciphertext untouched.

### 1.4 Booleans
Stored as `'0'/'1'` text (sometimes `''`). Rendered as a 2-option select (`Yes`/`No`, or custom labels e.g. `Female`/`Male`).

### 1.5 Generic list/search screen (identical in every SPA module)
- Header: title, free-text **Search** box (live search on input), **Clear**, radio filter set (module specific), `+` (new), **Options** toggle.
- Options panel: Category select (every column of the table, label = `*_titl`), condition select, **More** -> second condition with AND/OR, category2, condition2, text2; "No of rows" (default 20), "Rows from" (offset).
- Conditions (`styp`): 1 Start with, 2 Contain (default), 3 Between (start,end), 4 Greater than, 5 Equal, 6 Less than, 7 In, 8 Not In, 9 Not Equal. Text columns compare case-insensitively (`lower(col) LIKE lower('%txt%')`); integer columns: 1/2/5 = equality.
- Paging bar: Next, Index, Refresh, First, Previous, Next Page. Count query `SELECT count(*) ... WHERE 1=1 <where>` shows "No of selections=N".
- Sort: clicking a column header sets `ORDER BY col`; each click toggles ASC/DESC.
- Footer exports (hidden when `HIDE_EDIT>=1`): **XML** (with embedded XSL stylesheet), **DOC** (RTF), **CSV**, **PDF** (pdfmake, client side), and for some modules LaTeX, JSON, TXT. Exports contain the rows currently loaded (current page), not the full result set.
- Row click on the serial number -> Edit; click on the name -> Details view.
- `sel` / `sel_rule` hidden fields = pre-filter injected by links from other modules (e.g. ward -> families, family -> members).

### 1.6 CGI (old UI) generic actions
Every `*_c` program supports `action=` `list`, `list_adv` (advanced search form with per-field condition `cond_<field>`/`txt_<field>`), `search`, `view`, `edit`, `add_new`, `insert`, `inserted`, `update`, `delete`, `update_selections`/`insert_selections` (checkbox bulk ops, "Check all/Uncheck all"), `xmld` (XML download incl. photo), `print_txt`, `qrcode_display`, `import`, `to_js`; output format radio: Html / Text / Xml / CSV / Doc(RTF) / PDF (libharu) / PS / SQL. Bulk status change: `UPDATE <table> SET status='%s' WHERE id='%s'` for each checked row. Default list order `ORDER BY <sort> <ord>, a.id`. Permission failure -> "Permission denied" or redirect `./login_c?action=list`.

### 1.7 Audit trail (`opr_status`)
Every SPA insert/update/delete is wrapped in a transaction together with
`INSERT INTO opr_status VALUES (<random id>, <cookie 'ccom' user>, <today yyyy-mm-dd>, <record id>, <table name>, <'insert'|'update'|'delete'>, '', <hh:mm:ss>)`
i.e. columns `id, opr_id(user), entry_date, call_no(record id), form_no(table name, although column is int4), type(action), rec_data(''), comment(time)`.
The CGI writes `type='<table>.entry|.edit|.delete'`, `form_no=<numeric form code>` (family 246, parishioner 266, parish_ward 265 ...), `comment='Edited at <time> from <REMOTE_ADDR>'`. 35k+ rows exist. Rebuild: proper audit log (who, when, table, record, action, before/after JSON).

### 1.8 Permissions
`passcheck(level)` - 1 view, 2 insert, 3 update, 4 delete. Compares `project.js PASSWORD` with cookie `ccom_pass`. In this install `PASSWORD=""`, so **the SPA has no effective access control**. `HIDE_EDIT` flag (project.js) hides all add/edit/export links (read-only kiosk mode). CGI has `pass_table` (0 rows) and `no_permission` handling.

### 1.9 Photos / documents
- Separate table per entity: `<entity>_photo(id varchar(50) PK, image text = base64, doc_type varchar(50) e.g. image/jpeg)`.
- Photo row id = `"<record id>.<parish_id>"` (SPA, e.g. `2102.103`); CGI sometimes looks up `"<id>,<parish_id>"` (inconsistent).
- Upload: "Select image" -> file chooser, preview, client-side **Resize** (max width/height default 300 px), "Save image" (`INSERT INTO <table>_photo (id,image,doc_type)`), "Delete image" (`DELETE ... WHERE id=`). Served by CGI `document?table=<t>_photo&id=<id>`. CGI variant supports any file type (View file / Audio / Video / Document).
- Usage: only 1 member photo, 0 family photos in this DB.

---

## 2. Families

**Menu:** Home buttons "Families"; top nav > Families (`#family`); legacy menu Parish > Families (`sub_menu_items` id 146, link `family`). CGI: `family_c`.
**Purpose:** The parish family register ("Athmasthithi" / "Aalmasthithi" = family status register book). One row per household.

### 2.1 Table `family` (483 rows; 468 current, 15 status `transfer`)
| Column | Type | UI label (SPA form) | Input | Filled rows | Meaning / rules |
|---|---|---|---|---|---|
| id | int4 | Id (hidden on form) | hidden | 483 | PK (random/max+1) |
| parish_id | int4 | Parish id (hidden) | hidden | 483 | = UID |
| family_no | int | **Athmasthithi No** | number | 481 | Family register number, manual, not unique-enforced |
| athmasthithi_book | int4 | Athmasthithi book No. | number | 478 | Register book number |
| athmasthithi_page | int4 | Athmasthithi page No. | number | 478 | Page in register book |
| house_no | varchar(150) | House no | number-styled text | 1 | House number (CGI writes it with `%d` = integer) |
| ward_no | int4 | Ward no | number | 482 | FK by value to `parish_ward.ward_no` (not id). Prefilled from list filter `family_SEL` when creating from a ward |
| family_name | varchar(150) | Family name | text | 483 | House/family name (required in practice - every row has it, no validation) |
| family_name_malayalam | varchar(200) | Family name in Malayalam | text | 0 | |
| *group heading "Head of Family"* | | | | | |
| head_person | varchar(150) | Official Name | text | 483 | Free-text name of head; **not linked to a parishioner row** |
| head_person_father | varchar(150) | Father of Family Head | text | 468 | |
| head_person_mother | varchar(150) | Mother of Family Head | text | 458 | |
| *group heading "Wife/Husband Head of Family"* | | | | | |
| head_person_wife_details | varchar(250) | Name, Diocese, Parish, Family of Father, Mother | text | 438 | Spouse details as one string |
| place | varchar(150) | Place | text | 440 | |
| phone_no | varchar(150) | Phone no | text | 473 | Comma-separated list; each rendered as `tel:` link |
| address | text | Address,P.O, Pincode | text | 409 | |
| residing_from | varchar(150) | Residing from | text | 149 | Free text ("Residing From, and Date" on certificate) |
| land_in_possession | varchar(200) | Land in possession | text | 0 | |
| nature_of_house | varchar(100) | Nature of house | text | 0 | |
| christian_category | varchar(100) | Christian category | text | 0 | |
| date_of_separation | varchar(150) | Date of separation | text | 107 | Date the family separated from parent family (free text) |
| registration_year | int4 | Registration year | number | 147 | |
| cultivation | varchar(200) | Cultivation | text | 0 | |
| monthly_income | float8 | Monthly income | number | 338 | |
| subscribed_publications | varchar(200) | Subscribed publications | text | 89 | Values seen: Deepika, Shalom, Cherusoonam, Amma, comma lists |
| status | varchar(100) | Status (radio) | radio + hidden text | 15 | `''` = Current; `transfer` = Transfered; `temp_transfer` = Temperary transfered. CGI dropdown uses `transfered` / `temp_transfered` (different spelling!) |
| ledger_page_no | int4 | Ledger page no | number | 0 | Unused (and overwritten in list query, see 2.3) |
| house_ownership | varchar(150) | House ownership | text | 0 | |
| dalit_family | bool | Dalit family | Yes/No select | 71 = Yes | Statistic flag |
| notes | text | Notes | textarea + encrypt | 0 | |
| ward_unit | int | Ward unit | number (last field) | 1 | FK by value to `ward_unit.unit_no` |

`family_photo`: id = `<family.id>.<parish_id>`, 0 rows.

### 2.2 Entry/edit form (SPA `family_view`) - field order
Buttons INSERT (top and bottom) on new; on edit: Update, Delete (-> confirm page "DELETE DATA ID:n" + Delete), links "New Parishioner Entry" and "New Parishioner Entry with Registers" (pre-set family id), "Select image" (photo upload).
Order: Athmasthithi No, Athmasthithi book No., Athmasthithi page No., House no, Ward no, Family name, Family name in Malayalam, [Head of Family] Official Name, Father of Family Head, Mother of Family Head, [Wife/Husband Head of Family] spouse details, Place, Phone no, Address, Residing from, Land in possession, Nature of house, Christian category, Date of separation, Registration year, Cultivation, Monthly income, Subscribed publications, Status radios (Temperary transfered / Transfered / Current), Ledger page no, House ownership, Dalit family, Notes, Ward unit.
New-record defaults: numbers 0, texts empty, `ward_no` = current ward filter, `parish_id` = UID.
After save: result panel with links Close, Close and Refresh, Family New Entry, New Parishioner Entry, New Parishioner Entry with Registers.
Validation: **none** (no required fields, no duplicate check).

### 2.3 List view (SPA `family_search`)
- Filters: radio **Current** (default: `status=''`), **All**, **Temp Transfered** (`status='temp_transfer'`), **Transfered** (`status='transfer'`); hidden ward filter `sel` -> `ward_no = <n>` (set when arriving from a ward); checkbox **Enable Athmasthithi Report**.
- Search categories: every family column (Contain default).
- Sort links: family_no, Name (family_name), Family head (head_person), Ward No, Athmasthithi No (family_no), House No (`ORDER BY CAST(house_no AS int)`). Default: no ORDER BY (insertion order).
- List SQL: all family columns but `ledger_page_no` is replaced by `(SELECT count(*) FROM parishioner p WHERE p.family_id=a.id)` (all statuses) - this count feeds the PDF "Members" column.
- Row layout: `n.` (edit link) | **Family name** (details link) / "Family Head: x" / "Athmasthithi No: n" / "Ward No: n" (link -> ward list) / phone links / "House No. x ID: id" / links **Aalmasthithi Certificate**, **Transfer** | "Members (n)" link where n = `SELECT count(*) FROM parishioner WHERE family_id=<id> AND status=''` (opens member list filtered by family).
- Exports: XML, DOC, CSV (all 31 columns), PDF (Sl.No., Name, Family Head, Ward, House No., Family No., Phone No., Members), and when "Enable Athmasthithi Report" is ticked: **Athmasthithi Report** (RTF, one page per family: family name heading, Family No., Athmasthithi Book/Page, Ward/House No., Phone/Mobile No., Address, then "Members" table: Name (Baptismal name), Family Position, Birth Date, Baptism Date, Confirmation date, H.Communion Date, Marriage Date, Date of Ordination/Profession, Notes; members = `status=''` ordered by `sort_order`).

### 2.4 Details view (`family_details`)
Photo (if any); "Print: Aalmasthithi Certificate * Athmashithi Report"; heading = family name; Edit link; fields: Athmasthithi No, Athmasthithi Book/Page, Ward/House No., Phone/Mobile No., Address; heading **MEMBERS** with table: No (edit link), Name (details link), Bapt.Name, F.Position, Birth, Baptism, Confirmation, H.Communion, Marriage, Ordination/Profession, Notes. Members query: `WHERE family_id=<id> AND status='' ORDER BY sort_order`.

### 2.5 Actions / flows
| Action | Behaviour |
|---|---|
| Create | INSERT all columns; audit row. No member is created automatically for the head. |
| Edit | `UPDATE family SET <all columns incl. id> WHERE id=<original id>` |
| Delete | `DELETE FROM family WHERE id=<id>` (CGI also `AND parish_id`, and deletes `family_photo`). **No cascade, no check for members/registers** -> orphans (315 members in data). Rebuild: block delete when members exist, or soft-delete / archive to `removed_family`. |
| Transfer (family) | "Transfer" link opens Transfer Register entry pre-filled (family_name, head_of_family=head_person, family_id, ward, date_of_transfer=today) and lists members whose `status='transfer'` into `members_name` ("Name(Baptismal name), ..."). Saving the transfer register does **not** change family/member status; the user separately edits family Status -> Transfered. Data: 12 of 15 transfer entries have family status `transfer`, 3 do not; 9 current members still sit in transferred families. Rebuild: transfer action should set family + selected members status in one transaction. |
| Certificate | "Aalmasthithi Certificate" -> certificate_issue_new(family id, cert_id 19). Certificate (RTF) "AALMASTHITHI CERTIFICATE", Certificate No, rows: Aalmasthithi No, Aalmasthithi Book/Page, Ward/House No. (`ward_no. ward_name / house_no`), Family Name, Head of Family, Head person's Father, Head person's Mother, Wife/Husband Details, Place, Address, Phone No., Residing From and Date, Notes, then per member (current, ordered): MEMBER n - Name, Family Position, Phone No. E-mail, Pious Asso.Membership, Religious Study, Education, Blood group, Occupation + baptism/confirmation/holy communion/marriage data pulled from the registers by `reg_id`. |
| Bulk status (CGI) | Check rows -> `UPDATE family SET status=...` |
| Autocomplete (CGI, used by register forms) | `SELECT f.family_name, f.id, ... UNION SELECT f.family_name, f.id, p.baptismal_name, p.id, p.name, p.date_of_birth, p.baptism_date, p.name_father, p.name_mother, p.confirmation_date, f.family_no FROM family f, parishioner p WHERE p.family_id=f.id AND lower(f.family_name) LIKE lower('<txt>%') ORDER BY family_name LIMIT 20` -> XML `<items><f1>..<f11>`. Lets a register form pick family + member and prefill parents/dates. |

### 2.6 CGI-only prints (`family_c`)
- **Athmasthithi Print view** (`xml=hpdf`, libharu PDF): per family "Family No: n Athmasthithi book: b/p", "Head of family", "Phone No", "Ward No", "Address", then members `%d. name (baptismal name)` with Date of Birth, Date of Baptism, Date of Confirmation, Date of Marriage, Notes. Member query includes **all statuses**: `SELECT baptismal_name, name, family_position, dob, baptism, confirmation, marriage, death_details, married, status, family_head, notes FROM parishioner WHERE family_id=? AND parish_id=? ORDER BY sort_order`.
- RTF "members" sheet with Malayalam names and embedded photos (`SELECT a.id, a.name_malayalam, a.family_position, ... ORDER BY sort_order`), heading "<family> Ward: n", columns "Family ID, NO.", member photo.
- CSV label sheet lines `F<family_no>,"<family_name>"," Phone.No.<phone>","<address>"` and `M<...>` member lines (looks like address-label / mail-merge export).
- List columns (CGI): family_name / Family Head / Ward / House No / Phone + "Members(n)" link (`parishioner_c?action=search&sel=<id>&sel_rule=current`).

---

## 3. Members (Parishioners)

**Menu:** Home "Members"; nav > Members (`#parishioner`); legacy Parish > Parishioners (id 166). CGI: `parishioner_c`.

### 3.1 Table `parishioner` (2606 rows)
Status distribution: `''` (current) 2292, `transfered` 122, `transfer` 47, `Deceased` 137, `Married` 8.
| Column | Type | SPA label | Input / lookup | Filled | Meaning |
|---|---|---|---|---|---|
| id | int4 | Id | hidden | | PK |
| parish_id | int4 | | hidden | | |
| family_id | int4 | Family id | number; **required** ("Family ID not entered") | 2605 | FK -> family.id; prefilled from family context |
| baptismal_name | varchar(100) | Baptismal name | text | 2591 | Christian name |
| name | varchar(100) | Name | text | 2606 | Civil/official name |
| family_position | varchar(100) | Family position | text + helper select | 2600 | Relation to head. Select options: Family Head, Son, Daughter, Wife, Son of Son, Daughter of Son, Sister, Brother, Mother, Father, Grandfather, Grandmother, Half Brother, Half Sister, Cousin, Granddaughter, Grandson, Daughter In Law, Father In Law, Mother In Law. CGI list adds: Son In Law, Son of Daughter, Daughter of Daughter, Aunty, Wife of Brother, Nephew, Grand Father/Grand Mother. Free text allowed: data has ~250 variants like "Son of <name>", "Wife of <name>" (top: Family Head 537, Daughter 531, Son 467, Wife 396, Mother 70, Daughter In Law 50) |
| sort_order | int4 | Sort order | number | 2182 | Display order within family (0..17; head usually 1) |
| date_of_birth | date | Date of birth | date | 2464 | Age shown in list = current year - birth year |
| female | bool | Male/Female | select Female=1 / Male=0 | F 1479 / M 1127 | |
| baptism_date | date | Baptism date | date | 2282 | Synced into baptism register |
| confirmation_date | date | Confirmation date | date | 1426 | |
| marriage_date | date | Marriage date | date | 1301 | |
| holy_eucharist_details | varchar(300) | **Holy communion Date** | date (stored as yyyy-mm-dd text or '') | 861 | First holy communion date (column name is legacy) |
| annual_confession | text | **Date of Ordination/Profession** | date-styled text | 2 | Repurposed column |
| religious_details | varchar(500) | **Pious Association Membership** | text | 253 | Values: CML, KCYM, Mathrudeepthi, AKCC, Mission League, Thirubalasakhyam... |
| education | text | Education | text + select: Below SSLC, SSLC or Equivalent, +2/HSC, Graduation, Post Graduation, Ph.D | 1894 | (data also: Diploma, P.D.C) |
| occupation | varchar(100) | Occupation | text + select: Agriculture, Business, Casual Worker, Domestic Duties, Teacher, Student, Govt.Employee, Pvt.Employee, Lawyer, Medical-Physician, Medical-Nurse etc., Retired from work, Unemployed | 1755 | (data also: House Wife 590, Daily Wages 129, Studying, Nurse) |
| place | varchar(100) | Place (data_form: "Place of work") | text | 1173 | |
| religious_study | text | Religious study | text | 1587 | Catechism class completed (values like 10, 5th, 12, +2) |
| parish_duties | varchar(300) | Parish duties | text | 5 | |
| death_details | varchar(300) | Death details | text | 2 | |
| name_father | varchar(100) | Name of father | text | 2555 | |
| name_mother | varchar(100) | Name of mother | text | 2532 | |
| name_wife | varchar(100) | Name of Husband/wife | text | 253 | |
| phone_no | varchar(100) | Phone No | text | 1336 | |
| mob_no | varchar(100) | Mobile No | text | 1275 | |
| e_mail | varchar(100) | E mail | text | 180 | |
| blood_group | varchar(100) | Blood group | text + select: A+, A-, AB+, AB-, B-, B+, O+, O- | 1197 | |
| present_address | text | Present address | textarea | 4 | Address if living away |
| married | bool | Married | Yes/No | 1613 yes | |
| status | varchar(100) | Status (radio) | Temporarily transfered=`temp_transfer`, To transfer=`transfer`, Deceased=`Deceased`, Current=`''`, Transfered=`transfered` | 314 non-current | Drives "current" filters everywhere |
| family_head | bool | Family head | Yes/No | 286 yes | Flag (see 3.6) |
| represent_family | bool | Represent family | Yes/No | 800 yes | Meaning unclear (voting/representative member?) |
| special_attention | bool | Attention/UOR | Yes/No | 16 | Shows red "UOR" badge in list |
| name_malayalam | varchar(200) | Name malayalam | text | 10 | |
| married_and_reside | bool | **Divorced** | Yes/No | 46 | Label says Divorced (CGI label "Married and reside") - ambiguous |
| notes | text | Notes | textarea + encrypt | 32 | |

`parishioner_photo`: 1 row (`id = <parishioner.id>.<parish_id>`, jpeg base64 ~46 KB).

### 3.2 Entry/edit form (SPA `parishioner_view`) - order
Family id, Baptismal name, Name, Family position (+select), Sort order, Date of birth, Male/Female, Baptism date, Confirmation date, Marriage date, Holy communion Date, Date of Ordination/Profession, Pious Association Membership, Education (+select), Occupation (+select), Place, Religious study, Parish duties, Death details, Name of father, Name of mother, Name of Husband/wife, Phone No, Mobile No, E mail, Blood group (+select), Present address, Married, Status radios, Family head, Represent family, Attention/UOR, Name malayalam, Divorced, Notes.
New defaults: family_id = current family filter, all dates `01/01/1000`, sort_order 0.
Validation: only `family_id` non-empty. No check that the family exists, no duplicate-person check, no date sanity check.

Edit screen extras (for existing id):
- Buttons: **Update Baptism Register**, **Update Confirmation Register**, **Update Holy Comm. Register**, **Update Betrothal Register**, **Update Marriage Register**, **Update parishioner**, **Delete**; CGI also "UPDATE ALL" (`action=update_all`, "Update including Registers").
- Collapsible **Certificates** section (also on details view): God Parent Certificate (cert 12), Conduct Certificate (13), Parishioner Certificate (15), Community Certificate (16), Pre Marriage Course (20), NOC For Betrothal (Form A) (opens betrothal entry mode 2); "Registers Edit/Entry": Baptism / Confirmation / Holy communion register View/edit + New Entry; Betrothal and Marriage View/edit + New Entry (looked up by `female_reg_id` if female else `male_reg_id`); Death register View/edit + New Entry; **New Entry as Religious Member**.
- "Select image" photo upload.

### 3.3 Register sync side effects (important)
Member <-> register link: `<register>.reg_id = parishioner.id` (marriage/betrothal: `male_reg_id` / `female_reg_id`). Each button issues:
| Button | SQL |
|---|---|
| Update Baptism Register | `UPDATE baptism_register SET baptism_name=baptismal_name, pet_name=name, name_of_father, name_of_mother, date_of_birth, date_of_baptism=baptism_date, confirmation_date, family_id WHERE reg_id=<member id>` (CGI version also sets `holy_communion_date`) |
| Update Confirmation | `UPDATE confirmation_register SET baptism_name, civil_name=name, date_of_confirmation, name_of_father, name_of_mother, date_of_birth, date_of_baptism, family_id WHERE reg_id=<id>` |
| Update Holy Communion | `UPDATE holy_communion_register SET baptism_name, surname=name, name_of_father, name_of_mother, date_of_baptism, family_id, pet_name=name, date_of_holy_communion=holy_eucharist_details WHERE reg_id=<id>` |
| Update Betrothal | male: `male_baptism_name, male_civil_name, male_name_of_father, male_name_of_mother, male_date_of_birth, male_date_of_baptism WHERE male_reg_id=<id>`; female: same with `female_` prefix |
| Update Marriage | male: `bridegroom_baptism_name, bridegroom_civil_name, bridegroom_name_of_father/mother, bridegroom_date_of_birth, bridegroom_baptism_date, male_family_id WHERE male_reg_id`; female: `bride_*`, `female_family_id WHERE female_reg_id` (SPA male branch has a bug: uses `family.id` instead of the member's family_id) |
| Update with Registers (`parishioner_update_reg`) | UPDATE parishioner then the 5 register updates fired 300/800/1300/1800/2300 ms later (no transaction) |
Data linkage today: baptism 2255/2997 rows linked, confirmation 1382/1427, holy communion 1896/2591, marriage male 642 / female 1098 of 1808, death 38/70.
Rebuild: make the member the single source of personal fields (name, parents, DOB, sacrament dates) and have register views read them, or sync inside one transaction with an explicit "push to registers" action.

### 3.4 List view (SPA `parishioner_search`)
- Filters: radio Current (default, `status=''`), All, Temp Transfered (`temp_transfer`), Transfered (`transfer` - note: rows with `transfered` are not reachable by this radio); `sel` = family filter (`family_id=<id>`) set from family "Members (n)" link.
- Default sort `ORDER BY sort_order`. Sort links: Name, Age (`ORDER BY date_of_birth`), Family position (`ORDER BY sort_order`), Mob no; extra column + sort appears when search category is Blood Group or E mail.
- Row: `n.` (edit) | red "UOR" if special_attention | **name (baptismal name)** (details) / family name + ", Ward: n" (looked up per row: `SELECT id, ward_no, family_name FROM family WHERE id=<family_id>`) / "Certificates" link | "DOB: dd/mm/yyyy Age: n" | Family position | phone + mobile (tel links) [| blood group | e-mail].
- Header links: `+` (new), `+R` (new with registers), "New Entry", "New Entry with Registers".
- Exports: XML, DOC, CSV, PDF (No., Name, Family position, Mob no), LaTeX, JSON, TXT.
- CGI list extras: columns Family id / Name / Family position / Date of birth; **BIRTH DAY** month links (`category=month&txt=MM`, `sort=day`) and **Wedding DAY** month links (`monthw`, `dayw`) computed via `strftime('%m'/'%d', date_of_birth|marriage_date)`.

### 3.5 Details view
Photo, name, family name link (-> family details), Certificates section (as 3.2), Edit link, then all fields as label/value (Name, Baptismal name, Family Name, Ward, Family position, DOB, Female, Baptism, Confirmation, Marriage, Holy communion, Pious Association, Education, Occupation, Place, Religious study, Parish duties, Ordination/Profession, Death details, Father, Mother, Spouse, Phone, Mobile, E mail, Blood group, Present address, Married, Status, Family head, Represent family, Sort order, Attention/UOR, Name malayalam, Divorced, Notes). Export buttons as list.

### 3.6 Family head - how it actually works
Three independent, unsynchronised representations:
1. `family.head_person` (+father/mother/spouse) - free text on the family record; used on certificates/reports.
2. `parishioner.family_position = 'Family Head'` - 537 rows; per family: 441 families have exactly one current, 40 none, 2 two.
3. `parishioner.family_head = 1` flag - 286 rows; 208 families have none, 8 have two.
Nothing enforces one head per family or syncs the name. Rebuild: designate head as a member reference (`family.head_member_id`), derive `head_person` text from it, keep `family_position` as relation-to-head lookup; migrate using family_position='Family Head' first, then flag, then name match.

### 3.7 Status, death and transfer of members
- Mark deceased: set Status radio = Deceased (manual). Death register entry is separate (`death_register_new(member id)` prefills from member; saving does not touch member status). Data: 137 Deceased, only 23 of them have a linked death register row; 2 death-register-linked members are not marked Deceased.
- Transfer: Status "To transfer" (`transfer`) -> those members are listed on the family's Transfer Register entry; later "Transfered" (`transfered`). `temp_transfer` = temporarily away. `Married` (8 rows, not in UI list) = married out (legacy value).
- Move member to another family: only by editing `family_id` (number) - no picker, no history.
- Delete: `DELETE FROM parishioner WHERE id=` (+photo in CGI); registers keep dangling `reg_id`. `removed_parishioner` archive exists but is never written.
- Rebuild rules: status enum {current, temp_transferred, to_transfer, transferred, deceased, married_out}; deceased should require/offer death register entry and set date; transfer should be a family-level or member-level action that writes the transfer register and updates statuses atomically; delete should be soft.

### 3.8 Derived / computed values
- Age = year(today) - year(date_of_birth) (no month/day; sentinel dates give ~1026).
- Members count per family = `count(*) WHERE family_id=? AND status=''`.
- Families per ward = `count(*) FROM family WHERE ward_no=? AND status=''`.
- Reports page (info.js) counters: No of Families (status ''), No of Members (status ''), No of Transfered Families/Members (status 'transfer'), No of Religious Members (all), plus register counts within a date range; each number links to the filtered list; "PRINT STATUS REPORT" RTF.

---

## 4. Member entry with registers ("New Entry with Registers", `data_form`)

**Entry points:** family edit/result links "New Parishioner Entry with Registers", member list `+R`; legacy `data_form_c?action=add_new&sel=<family_id>`. Table `data_form` (338 rows, all with valid family_id) keeps the raw wizard submission.

Form (labels): Family Name (shown, looked up from family id), Family id, Name, Name malayalam, Male/Female, Family position (+select incl. Granddaughter/Grandson), Sort order, Phone No., Mobil No., E mail, Blood Group (+select), Education (+select), Occupation (+select), Place of work, Religious study, Pious Asso.Membership, Baptismal name, Baptism Reg.No., Name of Father, Name of Mother, Date of birth, Place of birth, Date of baptism, Baptised at, Godfather (Name, Diocese, Parish, House, Father), Godmother (...), Baptised by, Confirmation Reg.No, Confirmation date, Place of confirmation, Minister, Name of Godfather, Name of Godmother, Holy communion Reg.No., Holy communion Date, Holy communion Place, Holy communion Minister, Married, Marriage Reg.No., Marriage date, Wife/Husband name, baptism name, house name, diocese, parish, Name of father, Name of mother, date of birth, baptism date, Blessed by, Place of marriage, Witness 1, Witness 2 (Name, Diocese, Parish, House, Father), Religious name, Congregation, Date of ordination, Date of profession, Date of ordination/profession, Status (Temp transfer/Transfer/Deceased), Family head, Represent family, Attention/UOR, Divorced Yes/No, Parish duties, Death details, Notes.

Insert chain (sequential, callbacks with 10-200 ms delays, **not atomic**):
1. `INSERT INTO data_form (...)` (requires family_id).
2. If name length > 1: `INSERT INTO parishioner` (new random id = `parishioner_id`; baptism_date = date_of_baptism; present_address blank).
3. If date_of_baptism != sentinel: `INSERT INTO baptism_register` (house_name = family name, registration_no = Baptism Reg.No, male = not female, parish/diocese = project constants, godparents, baptised_by/at, `reg_id = parishioner_id`, family_id, confirmation_date, holy_communion_date).
4. If confirmation_date set: `INSERT INTO confirmation_register` (name_of_godfather_mother = "godfather, godmother", reg_id, family_id).
5. If holy communion date set: `INSERT INTO holy_communion_register` (registration_no = hc_reg_no, communion_given_by = hc_minister, from_other_parish = hc_place (bug), reg_id, family_id).
6. If married = 1: `INSERT INTO marriage_register` - male member as bridegroom with spouse as bride, or female member as bride with spouse as bridegroom; family_sl_no 0; date_of_marriage = marriage_date.
7. If religious_name length > 1: `INSERT INTO religious_member` (name = religious name, congregation, ordination/profession dates, entry_date today, `parishioner_id`).
Rebuild: one server-side transaction "Add member" with optional sacrament sections.

---

## 5. Parish wards

**Menu:** Home "Parish Wards", nav > Parish Wards (`#parish_ward`), legacy Parish > Parish wards (id 165). CGI `parish_ward_c`.
**Table `parish_ward`** (24 rows; ward_no 1-23 and 50):
| Column | Type | Label | Input | Filled |
|---|---|---|---|---|
| id | int4 | Id | hidden | |
| parish_id | int4 | | hidden | |
| ward_no | int4 | Ward no | number | 24 (unique in data, not enforced) |
| ward_name | varchar(150) | Ward name | text | 24 |
| feast_day | varchar(200) | Feast day | text | 0 |
| administration | text | Administration | textarea | 0 (ward office bearers) |
| notes | text | Notes | textarea | 0 |
`parish_ward_photo` (id `<id>.<parish_id>`).

- List: fixed `ORDER BY ward_no`; columns `n.` (edit) | Ward no (details) | Ward name + "Families (n)" link (n = current families with that ward_no) -> family list filtered by ward. Sort links Ward no / Ward name. Exports XML/DOC/CSV/PDF (No, Ward no, Ward name).
- Details: photo, Edit, all 7 fields.
- Families link to ward by **ward_no value**, not id; renumbering a ward orphans families. 1 family has ward_no 0; ward 50 has 5 families (special/"outside" ward - confirm with users).
- Delete: plain delete, no check for families.
- Ward name is printed on Aalmasthithi certificate (`SELECT ... FROM parish_ward WHERE ward_no=<family.ward_no>`).

## 6. Ward units
CGI `ward_unit_c` ("Ward units"), legacy menu Other > WARD UNITS. Table `ward_unit` (0 rows): id, parish_id, unit_no (Unit no), unit_name (Unit name), unit_leaders (Unit leaders), prayer_meetings (Prayer meetings), notes, ward_no (Ward no). List filter by ward (`sel` = ward_no), sort unit_no / unit_name / unit_leaders, "+" add with ward prefilled. `family.ward_unit` holds `unit_no`. Used by parishioner_feast_c heading "WARD/UNIT: <ward_name> <unit_name>". Not in SPA. Rebuild: optional sub-level of ward (ward -> unit -> family).

## 7. Religious members

**Menu:** Home "Religious members", nav (`#religious_member`), legacy Parish > Religious Members (id 172). CGI `religious_member_c`.
**Table `religious_member`** (40 rows, all linked to a parishioner):
| Column | Type | Label | Input | Filled | Notes |
|---|---|---|---|---|---|
| id, parish_id | | | hidden | | |
| name | varchar(100) | Name | text | 40 | Religious name (prefilled from member name) |
| phone_no | varchar(100) | Phone no | text | 20 | comma list |
| congregation | varchar(100) | Congregation | text | 37 | Free text (e.g. Sacred Heart Congregation, MCBS, Diocese of ...) - inconsistent spellings |
| present_address | text | Present address | textarea | 3 | |
| date_of_ordination | date | Date of ordination | date | 12 | priests |
| date_of_profession | date | Date of profession | date | 14 | religious sisters/brothers |
| notes | text | Notes | textarea | 1 | |
| entry_date | date | Entry date | date | 18 | |
| sort_order | int4 | Sort order | number | 21 | |
| member_category | varchar(200) | Member category | text | 0 | (Priest/Sister/Brother intended) |
| feast_month | varchar(20) | Feast month | text | 0 | |
| feast_day | int4 | Feast day | number | 0 | |
| parishioner_id | int | Parishioner id | number | 40 | FK -> parishioner.id |
- Create from member: "New Entry as Religious Member" loads the member (`... FROM parishioner a, family f WHERE a.family_id=f.id AND a.id=?`) and pre-fills name, phone, `parishioner_id`; or via data_form religious section. Standalone create also possible (parishioner_id 0).
- List: filter field "congregation" (`sel`), columns Name (details), Congregation, Date of ordination, Date of profession, Phone no; sorts on each. Details: photo, Edit, **Parishioner details** link, all fields; exports.
- Used by Parish Today (ordination and profession anniversaries) and Reports counter.

## 8. Institutions
SPA `#institutions` (linked from Activities page), CGI `institutions_c`, legacy menu Institutions > INSTITUTIONS. Table `institutions` (0 rows): id, parish_id, name (Name), administration (Administration), type (Type), year_of_establishment (Year of establishment), phone_no, address, e_mail (E mail), www_address (Www address), notes, entry_date (Entry date, default today). List: Name, Administration, Phone no; sorts name/administration/phone. Photo table `institutions_photo` (id = record id, no parish suffix).
`institution_members` (0 rows, no UI found): id, parish_id, institution_id (FK), name, family_name, phone_no, address, date_of_birth, joining_date, fees_paid (float), notes. Intended for schools/hostels run by the parish.

## 9. Family groups / group members
CGI `family_groups_c` (list title + description, link "Group members" -> `group_members_c?action=search&sel=<group id>`) and `group_members_c` (filter group_id; columns family (name looked up `SELECT family_name FROM family WHERE id`), member (`SELECT name FROM parishioner WHERE id`), receipts).
**Schema drift:** binaries use `family_groups(id, parish_id, title, description, notes, active)` and `group_members(id, parish_id, group_id, family_id, member_id, receipts, notes)`; the DB/sql files have `family_groups(id, id2, title, description, notes)` and `group_members(id, id2, group_id, family_id, receipts, notes)` (no parish_id/active/member_id). The CGI screens therefore cannot work on this DB. 0 rows. Purpose: arbitrary groupings of families/members (e.g. prayer units, subscription groups) with receipts amount. Rebuild: generic Groups feature (group -> members which may be a family or a person, with optional amount).

## 10. Feast days / birthdays / anniversaries
- CGI `parishioner_feast_c` "Parishioner feast days": current members joined `parishioner a, family y, parish_ward w WHERE a.family_id=y.id AND y.ward_no=w.ward_no AND a.status=''` (inner join: members of families without a matching ward are excluded), filters ward (`y.ward_no`) and unit (`y.ward_unit`), MONTH links; two lists: **BIRTH ANNIVERSARY** (`ORDER BY month, day` of DOB) and **MARRIAGE ANNIVERSARY** (`ORDER BY mmonth, mday` of marriage_date). Columns name, family, DOB, marriage date.
- SPA "Parish Today" (other module) shows per calendar day: Birth Days (parishioner join family, dob != sentinel, **no status filter - includes deceased/transferred**), Wedding Anniversary (from parishioner.marriage_date), Ordination and Profession anniversaries (religious_member), Death anniversaries (death_register).
Rebuild: one "Anniversaries" service with filters (date/month, ward/unit, current only) used by dashboard and print.

## 11. Removed families / removed members (archive)
Legacy menu MAIN > REMOVED FAMILIES / REMOVED PARISH MEMBERS (PHP era). 0 rows; only the generic XML import writes them (CGI has an UPDATE for removed_parishioner but no screen in this build).
- `removed_family`: id, house_name, head_person, ward_no, phone_no, athmasthithi_page, address, residing_from, land_in_possession, nature_of_house, category, vehicle_details, date_of_separation (date), registration_year, cultivation, monthly_income, subscribed_publications, notes, name_malayalam.
- `removed_parishioner`: id, baptismal_name, name, family_position, place, name_father, name_mother, date_of_birth, Female, occupation, phone_no, mob_no, e_mail, education, blood_group, present_address, remarks, married, status, family_head, represent_family, family_id, sort_order, special_attention, name_malayalam.
Rebuild: replace with soft-delete (`deleted_at`, `removed_reason`) on family/member; migrate nothing (empty).

## 12. Person relations (`per_relations`, 0 rows)
id, relative_id (parishioner id), personal_id (parishioner id), relation_type varchar(200). Legacy menu MAIN > PARISHIONER RELATIONS. No UI. Rebuild candidate for cross-family relations (e.g. married-out daughter -> parents' family).

## 13. Parishioner events (`parishioner_events`, 0 rows)
id, event_name, event_date, event_place, reg_id (parishioner id). Legacy menu MAIN > PARISHIONER EVENTS. No UI. A per-person timeline.

## 14. Sunday school staff / students (0 rows, no current UI)
- `sunday_school_staff`: id, parish_id, prefix (Mr/Sr/Fr...), name, house_name, class, subject, section, address, date_of_birth, phone_no, qualifications, joining_date, date_updated, notes; photo table.
- `sunday_school_students`: id, parish_id, baptism_name, name, house_name, batch (int), address, date_of_birth, phone_no, class, entry_date, parents_name, phone, reg_id (-> parishioner.id); photo table.
Legacy menus Institutions > SUNDAY SCHOOL STAFF / STUDENTS. Note `parishioner.religious_study` (catechism class reached) is what is actually maintained.

## 15. Convent members (`convent_member`, 0 rows)
id, parish_id, name, date_of_first_profession, date_of_final_profession, from_date, to_date (varchar), parish, date_of_birth, phone_no, notes, feast_month, feast_day. Sisters residing in a convent in the parish (vs `religious_member` = vocations from the parish). Legacy menu Institutions > CONVENT MEMBERS.

## 16. Pious organizations (`pious_organizations` 1 row, `pious_org_member` 9 rows)
- `pious_organizations`: id, parish_id, name, administration, type (value seen: "Youth Association"), year_of_establishment, phone_no, address, notes, entry_date.
- `pious_org_member`: id, parish_id, name (free text, **not linked to parishioner**), address, notes, start_date, org_id (FK), active (bool; all 1).
Data entered through an older PHP/CGI (opr_status shows `pious_organizations.entry`, `pious_org_member.entry`); no screen in this build. Membership is in practice recorded as free text in `parishioner.religious_details` ("Pious Association Membership"). Rebuild: organization master + membership (member_id, role, from/to, active), and migrate `religious_details` tokens (CML, KCYM/K.C.Y.M, Mathrudeepthi, AKCC, Mission League, Thirubalasakhyam ...) after normalisation.

## 17. Parish details / parish / forane
- Menu "Parish Data" (`parish_details`) and CGI `parish_details_c` expect table `parish_details(id, parish_id, place, name, address_1, address_2, address_3, diocese, phone_no, pincode, email, web_site, vicar, asst_vicar, letter_head_size float, is_parish_emblem)` + `parish_details_photo` (emblem/letterhead) - **table absent in this DB**.
- `parish` (0 rows): id, place, name, forane, address, phone_no, established_year, entry_date, church_name, feast_day (date), patron, cath_families, other_families, parishioners, dalit_population, total_population, notes, web_site, pa_in, diocese, sync_id, date_of_sync (diocesan census/sync record).
- `forane` (0 rows): id, name, place, phone_no, address, established_year, notes.
- What is actually used: `project.js` constants - `PROJECT_TITLE` (church name, shown on home page), `UID`/`ID2` (parish id 103), `PARISH` (place), `DIOCESE`, `PROJECT_ADDRESS`, `PASSWORD`, `HIDE_EDIT`. Registers/certificates take parish and diocese from these.
Rebuild: single "Parish settings" record (name, church name, place, address lines, pincode, phone, email, website, diocese, forane, vicar, asst vicar, patron, feast day, emblem image, letterhead size) feeding certificates and headers; computed statistics (families, members, dalit families) instead of typed counts.

## 18. Family data entry (staging) and family register
- `family_data_entry_c` ("Family data entry"): same 31 columns as `family`, stored in `family_data_entry` (table absent), plus reads `data_form` by family; link "Import to main database" (`netaddr?action=import`). Offline/remote collection workflow; not used.
- `family_register` (0 rows): id, registration_no, house_name, remarks, book_no, book_page_no (float), family_id, from_other_parish (bool). Duplicates the athmasthithi book/page on `family`.

## 19. Monthly collection register (`ward_register`, 0 rows) - FK note only
id, house_name, head_of_family, amount, amount_paid, date_paid, book_no, book_page_no, family_id, ward_no, unit_no, entry_date, notes. Belongs to Accounts spec; listed because it depends on family/ward/unit.

---

## 20. Relationships (as used in practice)
| From | Column | To | Integrity in data |
|---|---|---|---|
| parishioner | family_id | family.id | 315 orphans (14 missing families) |
| family | ward_no | parish_ward.ward_no (value) | 1 family ward 0 |
| family | ward_unit | ward_unit.unit_no (value) | 1 non-zero, table empty |
| religious_member | parishioner_id | parishioner.id | 40/40 ok |
| baptism/confirmation/holy_communion/death register | reg_id | parishioner.id | 75%/97%/73%/54% resolvable |
| same registers | family_id | family.id | partial |
| marriage_register / betrothal_register | male_reg_id, female_reg_id, male_family_id, female_family_id | parishioner / family | partial |
| transfer_register | family_id | family.id | 15/15 |
| family_tomb_register | family_id | family.id | 0 rows |
| certificate_issue | parishioner_id / register_id (varchar), cert_id | parishioner or family id (family cert 19) | 2022 rows |
| data_form | family_id | family.id | 338/338 |
| group_members | group_id, family_id, (member_id) | family_groups, family, parishioner | empty |
| pious_org_member | org_id | pious_organizations.id | 9/9 |
| institution_members | institution_id | institutions.id | empty |
| sunday_school_students / parishioner_events | reg_id | parishioner.id | empty |
| per_relations | relative_id, personal_id | parishioner.id | empty |
| *_photo | id = "<rec id>.<parish_id>" | entity | - |

## 21. Business rules to carry into the rebuild (derived)
1. A member must belong to a family (only validation present in legacy).
2. "Current" = status empty; every count, family member list, certificate member list and athmasthithi report uses only current members, ordered by `sort_order`.
3. Family and member statuses are independent; transfers/deaths are recorded by setting status manually; registers (transfer, death) do not cascade.
4. Member personal and sacrament data is duplicated into the sacrament registers via `reg_id`; edits must be pushed explicitly ("Update ... Register").
5. Family number, book/page, ward, sort order are user-entered; no uniqueness or sequencing.
6. Deleting a family or ward does not touch dependents.
7. Certificates are issued from family (Aalmasthithi, cert 19) and member (God Parent 12, Conduct 13, Parishioner 15, Community 16, Pre-marriage course 20, Form A betrothal NOC) contexts and logged in `certificate_issue`.
8. Ward membership of a family is by ward number; ward family counts use current families.

## 22. Open questions
1. Meaning of `represent_family` (800 yes, up to 10 per family) - voting member? adult member? head-of-household representative for the parish assembly?
2. `married_and_reside` - SPA labels it "Divorced", CGI "Married and reside" (married but living in this family?). 46 rows yes. Must ask users.
3. Status values `transfer` vs `transfered` vs `Married`: is `transfer` "to be transferred" (pending) and `transfered` "done"? The family form uses `transfer` for "Transfered" while member form uses it for "To transfer".
4. Ward 50 (5 families) and ward 0 (1 family): special meaning?
5. Should family head be enforced unique, and should `family.head_person` text be replaced by a member link (2 families have 2 current "Family Head" members, 40 have none)?
6. Orphan members (312 current members in 14 deleted families) - restore families or re-home during migration?
7. `family.house_no` is nearly empty (1 row) although shown in lists; house number may have been kept in `family_no`/address - confirm.
8. Are pious organizations, Sunday school, convent members, institutions, family groups wanted in v1? No data/UI in current install.
9. Encrypted notes: checked - no notes start with the CryptoJS prefix `U2FsdGVkX1`, so the feature is unused in this DB; decide whether to keep it.
10. `annual_confession` is labelled "Date of Ordination/Profession" in the SPA but "Annual confession" in CGI; only 2 rows filled - confirm drop.
11. Whether "Age" should be exact (current code uses year difference only).
