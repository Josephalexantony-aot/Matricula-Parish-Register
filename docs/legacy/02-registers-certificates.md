# 02 – Sacrament Registers and Certificates (legacy PARISH INFO)

Reverse-engineered from: `htdocs/parish_new/*.js` (the live SPA, which sends SQL to `cgi-bin/parish_new/get_json_data`), the compiled CGI programs `*_register[_c]`, `certificate_issue_c`, `registers[_c]`, the `sql/*.sql` schema files and a read-only snapshot of the live SQLite DB (Dec 2026). No personal data is reproduced here; counts are aggregates.

## 0. Summary

| Register / certificate | Table | Rows | Used? | Complexity |
|---|---|---|---|---|
| Baptism Register | `baptism_register` | 2 997 | yes (heavily) | M |
| Holy Communion Register | `holy_communion_register` | 2 591 | yes | M |
| Confirmation Register | `confirmation_register` | 1 427 | yes | M |
| Christian Initiation Register | `initiation_register` | 0 | no (menu only) | M (56 cols, plain CRUD) |
| Betrothal Register (+ NOC Form A flow) | `betrothal_register` | 305 | yes | H (two parties, 3 entry modes) |
| Marriage Register | `marriage_register` | 1 808 | yes | H (two parties) |
| Death Register | `death_register` | 70 | yes (since 2024) | M |
| Family Tomb Register | `family_tomb_register` (+`_photo`) | 0 | no | L |
| Transfer Register | `transfer_register` | 15 | yes | M |
| Register menu page | – (`registers`, `registers_c`, `registers_page.js`) | – | yes | L |
| Certificate Issue log | `certificate_issue` | 2 022 (966 old 2015-20, 1 056 new 2024-26) | yes (heavily) | H |
| Print setup | `printing_setup` | 1 | not used by current printing | L |
| Signatory | `signed` (only `id`) | 0 | no | – |
| Cert: Baptism (2) | baptism_register | 79 new / 195 old | yes | M |
| Cert: Birth (1) | baptism_register | 0 new / 27 old | rare | L |
| Cert: Confirmation (4) | confirmation_register | 7 | yes | M |
| Cert: Holy Communion (5) | holy_communion_register | 10 | yes | M |
| Cert: NOC Betrothal Form A (6 male / 60 female) | betrothal_register | 11 + 5 | yes | M |
| Cert: Betrothal Form B (7) | betrothal_register | 8 | yes | M |
| Cert: NOC Marriage Form C (8) | betrothal_register | 19 | yes | M |
| Cert: Marriage Form D (9) | marriage_register | 5 | yes | M |
| Cert: Marriage Form E (10) | marriage_register | 0 new | rare | M |
| Cert: Marriage Certificate Civil (90) | marriage_register | 19 | yes | M |
| Cert: God Parent eligibility (12) | parishioner | 27 | yes | L |
| Cert: Conduct (13) | parishioner | 6 | yes | L |
| Cert: Transfer (14) | transfer_register + family + parishioner | 14 | yes | H |
| Cert: Parishioner (15) | parishioner | 29 | yes | L |
| Cert: Community (16) | parishioner | 32 | yes | L |
| Cert: Death (17) | death_register | 10 | yes | M |
| Cert: Aalmasthithi / family status (19) | family + parishioner + all sacrament registers | **774** | yes – most used | H |
| Cert: Pre-marriage course application (20) | parishioner | 2 | rare | L |
| Cert: Initiation (3), Cert.Form (18), "Marriage cert. civil" (11 in dropdown) | – | 0 | **broken** in legacy | – |

Key facts:
* **No automatic numbering anywhere.** `registration_no` is free text typed by the clerk. Convention in the data: `<seq>/<year of the sacrament>` (e.g. `8/2026`), sequence restarting every year (96-99 % of patterned values match the event year). Old betrothal rows use plain integers 1–275. `Copy` is used as a registration no. for 92 baptism entries (and some others) — apparently "copy of an entry kept elsewhere". `book_no`/`book_page_no` exist but are almost always 0.
* **Primary keys are random**: `id = floor(random()*7e12)+50000` (`randno()` in common.js). Certificate number printed on every certificate = `certificate_issue.id` (13-digit random in the new app; old app 2015-2020 used sequential 1…966).
* **No cross-table side effects** in either the JS or the CGI layer: a marriage does not change parishioner status/marital fields or move the bride, a death entry does not mark the parishioner Deceased, baptism does not create a parishioner. The only writes outside the register are an audit row in `opr_status` (CGI) and the sync journal (JS `dbdo`). Linking is by pre-filling from the parishioner record and storing `reg_id`.
* The reverse sync exists: on the parishioner edit screen, buttons "Update Baptism/Confirmation/Holy Comm./Betrothal/Marriage Register" overwrite register fields from the parishioner record (§2.11).
* Certificates are generated **client-side as RTF** (`all_reports.js`), downloaded as `<type>_cert_<certNo>.rtf`. No Malayalam text, no emblem/letterhead drawing, no seal image; the top margin (≈1.7 in) is left blank for pre-printed letterhead. `printing_setup` and `hpdf_draw.h` are not used by the current certificate path.
* `cert_id` meanings changed between the old (2015-2020) and current (2024-2026) app — see §4.1.

---

## 1. Architecture of the legacy register screens

* Front end: one JS module per register (`baptism_register.js`, `holy_com_register.js`, `confirmation_register.js`, `initiation_register.js`, `betrothal_register.js`, `marriage_register.js`, `death_register.js`, `family_tomb_register.js`, `transfer_register.js`, `certificate_issue.js`) generated from a common template. Each module has: list/search (`_search`, `_rows`), detail view (`_details`, `_colms`), entry (`_new`, `_view`, `_insert`), edit (`_edit`, `_update`), delete (`_delete_check`, `_delete`), exports (PDF via pdfmake, XML/XSL, RTF, CSV, JSON, LaTeX, TXT).
* CGI programs `<register>_c` are the older server-rendered equivalents (same SQL, generic CRUD, XSL list templates, CSV/RTF export, audit insert into `opr_status`: `INSERT INTO opr_status (id, opr_id, entry_date, call_no, form_no, type, rec_data, comment) VALUES (…,'Edited at %s from %s')`). They contain **no** business logic beyond CRUD. `death_register`, `family_tomb_register`, `holy_communion_register`, `marriage_register` (without `_c`) are older builds of the same.
* Menu: `menu_items` id 3 "Registers"; `sub_menu_items` with `menu_id=3`: Baptism Register, Christian Initiation Register, Holy Communion Registor (sic), Confirmation Register, Betrothal Register, Marriage Register, Death Register, Family Tomb Register, Transfer register, Certificates (`certificate_issue_list?action=list`). SPA home button "Registers" → `#registers_page`, a 3×3 tile grid in this order: Christian Initiation, Baptism, Holy Communion / Confirmation, Betrothal, Marriage / Death, Family Tomb, Transfer (icons p1…p9.png). `registers_c` (CGI) renders the same 9 tiles plus footer links (Theme, Login, Admin/Setup, Backup, Guide, Entry status).
* Permission: every insert/update/delete calls `passcheck(2)`: if a site password (`PASSWORD`) is configured it must equal cookie `ccom_pass`, otherwise the login view is shown. No role distinction per register.
* Dates: entered/displayed `dd/mm/yyyy`, stored ISO `yyyy-mm-dd` (`norm_date`), read back with `strftime('%d/%m/%Y',…)`. `01/01/1000` (`DDAY`) is the "empty date" sentinel and is printed blank on certificates. Missing parts become `__`/`____` (some rows contain `____-__-__`-like garbage, e.g. 397 HC rows with empty date).
* Booleans `male` are stored `'1'`/`'0'` (select Yes/No). Certificates print `Male` unless value is `'0'`.
* Lists: 20 rows per page, "Refresh"/paging, search box with category select (any column) + operator (Contain, Start with, Between, Greater than, Equal, Less than, In, Not In, Not Equal), optional second condition with AND/OR, date range (From/To, defaults 01/01/1000–01/01/3000) applied to the register's main date column; sortable column headers. Hard delete (no soft delete).

### 1.1 Common "new entry from member" pattern

On the Member (parishioner) detail screen → "Certificates" section → "Registers Edit/Entry":

| Link | Action |
|---|---|
| Baptism register View/edit · New Entry | `baptism_register_details_par(pid,'reg_id')` (finds `baptism_register WHERE reg_id=pid LIMIT 1`) · `baptism_register_new(pid)` |
| Confirmation register View/edit · New Entry | same with `confirmation_register` |
| Holy communion register View/edit · New Entry | same with `holy_communion_register` |
| Betrothal register View/edit · New Entry | by `male_reg_id` or `female_reg_id` depending on `parishioner.female` |
| Marriage register View/edit · New Entry | by `male_reg_id` / `female_reg_id` |
| Death register View/edit · New Entry | by `reg_id` |
| NOC For Betrothal (Form A) | `betrothal_register_new(pid,'',2)` – one-sided betrothal entry (§2.5) |

`_new(pid)` loads `SELECT … FROM parishioner a, family f WHERE a.family_id=f.id AND a.id=pid` and pre-fills the form (family name → house name, baptismal name, name, father, mother, DOB, baptism date, parish = configured `PARISH`, diocese = configured `DIOCESE`, `reg_id = pid`, `family_id = parishioner.family_id`). Every field remains editable. Opening "New Entry" from the register list itself gives an empty form (`reg_id=0`).

---

## 2. Registers

### 2.1 Baptism Register — `baptism_register` (2 997 rows; 2 886 linked to a parishioner)

Purpose: canonical baptism book. Menu: Registers → Baptism Register (`#baptism_register`).

| Column | Type | UI label (SPA) | Meaning / notes |
|---|---|---|---|
| id | int (PK with parish_id) | Id | random id |
| parish_id | int | Parish id (hidden) | configured parish UID |
| house_name | varchar(100) | House Name | family/house name (prefilled from `family.family_name`) |
| registration_no | varchar(50) | Registration No | free text, convention `n/yyyy`, or `Copy` |
| baptism_name | varchar(100) | Baptism Name | |
| pet_name | varchar(100) | Civil name (CGI: "Official name") | civil/official name |
| male | bool | Male (Yes/No) | 1 066 male / 1 931 female… values '1'/'0' |
| name_of_father / name_of_mother | varchar(100) | Name of Father / Mother | |
| parish | varchar(100) | Parish | |
| diocese | varchar(200) | Diocese | |
| date_of_birth | date | Date of Birth | |
| date_of_baptism | date | Date of Baptism | list date filter |
| place_of_birth | varchar(150) | Place of Birth | |
| name_housename_of_godfather | varchar(200) | Name housename of godfather (CGI: "Name, housename,parish of godfather") | free text |
| name_housename_of_godmother | varchar(200) | … godmother | |
| baptised_by | varchar(200) | Baptised by | minister |
| baptised_at | varchar(200) | Place of Baptism | |
| remarks | text | Remarks (textarea) | |
| book_no | int | Book no | default 0 |
| book_page_no | float | Book/Page no | default 0 |
| reg_id | int | Reg id | → `parishioner.id` |
| family_id | int | Family id | → `family.id` |
| from_other_parish | varchar(100) | From other parish | free text |
| vicar | varchar(150) | Vicar | |
| confirmation_date | varchar(100) | Confirmation date | free text (not a date column) |
| holy_communion_date | varchar(100) | Holy communion date | free text |

Entry form order = table order above (id/parish hidden). No required fields, no validation (dates parsed loosely). A photo/scan can be attached in edit mode (`save_photo('baptism_register_photo_<id>')`).

List columns: `#` (→ edit) · "Name (Bapt.Name), House name" = `baptism_name (pet_name)` + house_name (→ details) · Date of baptism · link "Certificate". Default sort none; sort by house_name / date_of_baptism.

Detail view: link "Baptism Certificate Issue"; Name (links to parishioner `reg_id`), then all fields.

After insert: result popup with Close, New Entry, "Baptism Certificate Issue".

Certificates: Baptism (cert_id 2), Birth (cert_id 1).

### 2.2 Holy Communion Register — `holy_communion_register` (2 591 rows)

| Column | Type | UI label | Notes |
|---|---|---|---|
| id, parish_id | | | |
| house_name | varchar(100) | House name | |
| registration_no | varchar(50) | Registration no | `n/yyyy` |
| baptism_name | varchar(100) | Baptism name | |
| surname | varchar(150) | Surname | actually holds civil name (prefill = parishioner.name) |
| male | bool | Male | |
| name_of_father / name_of_mother | varchar(100) | | |
| parish / diocese | | | |
| date_of_holy_communion | date | Date of holy communion | prefill = `parishioner.holy_eucharist_details` (the parishioner table stores the HC date there) |
| date_of_baptism | date | Date of baptism | |
| communion_given_by | varchar(200) | **Minister** | |
| book_no, book_page_no | | | |
| reg_id, family_id | | | links |
| pet_name | varchar(150) | Pet name | also civil name; printed as "Civil Name" |
| from_other_parish | varchar(100) | **Place of holy Communion** | repurposed |
| vicar | varchar(150) | Vicar | |
| celebrant | varchar(150) | Celebrant | |
| remarks | text | Remarks | |

List: # · Registration no · House name · Name = `surname(baptism_name)` · Date of holy communion · Certificate. A standalone "new2" form also exists (blank, dates = today). Certificate: Holy Communion (5).

### 2.3 Confirmation Register — `confirmation_register` (1 427 rows)

| Column | UI label | Notes |
|---|---|---|
| house_name, registration_no, baptism_name | | |
| civil_name | Civil name | |
| male | Male | |
| date_of_confirmation (date) | Date of confirmation | prefill `parishioner.confirmation_date`; list date filter |
| place_of_confirmation | Place of confirmation | |
| minister | Minister | |
| name_of_father, name_of_mother, parish | | |
| celebrant | **Diocese** | repurposed: holds diocese (prefill = configured DIOCESE) |
| date_of_birth, date_of_baptism | | |
| name_of_godfather_mother | Name of godfather mother | single free-text sponsor |
| remarks, book_no, book_page_no, reg_id, family_id, vicar | | |
| from_other_parish | From other Parish | |

Form order: house_name, registration_no, baptism_name, civil_name, male, date_of_confirmation, place_of_confirmation, minister, father, mother, parish, celebrant(Diocese), DOB, baptism date, godparent, remarks, book, page, reg_id, family_id, vicar, from_other_parish. List: # · Registration no · House name · `civil_name (baptism_name)` · Date of confirmation · Certificate. Certificate: Confirmation (4).

### 2.4 Christian Initiation Register — `initiation_register` (0 rows)

Purpose: combined baptism/communion/confirmation register (newer Syro-Malabar format). Plain CRUD, no certificate (cert 3 "Initiation" is broken), no prefill from member. Columns (all text unless noted) in form order:
`register_no`, `family_name`, `baptismal_name`, `pet_name`, `date_of_birth` (date), `place_of_birth`, `date_of_baptism` (date), `male` (bool), `panchayat`, `panchayat_reg_no` (civil birth registration), address: `address_house_name`, `address_place`, `pin_code`, `district`, `state`, `country`; father: `name_of_father`, `baptismal_name_of_father`, `family_name_of_father`, `title_of_father`, `profession_of_father`, `religion_of_father`, `father_born_on` (date), `father_born_at`, `father_baptised_at`; mother: same set (`professon_of_mother` sic); `parish`, `diocese`; godfather: `name_of_godfather`, `family_name_of_godfather`, `parish_of_godfather`; godmother: same three; `minister`, `designation_place`, `baptised_at`, `remarks`, `book_no`, `book_page_no`, `reg_id`, `family_id`, `from_other_parish`, `vicar`, `confirmation_date` (text), `holy_communion_date` (text). New-entry defaults: all dates = today. List: Register no · Family name · Baptismal name · Date of baptism (date filter default today–today in header, 1000–3000 in search).

### 2.5 Betrothal Register — `betrothal_register` (305 rows; 109 rows have only the man, 93 only the woman = Form A NOC entries)

| Column | UI label | Notes |
|---|---|---|
| registration_no | Registration no | plain integers (old) or `n/yyyy` |
| male_baptism_name, male_civil_name, male_house_name, male_name_of_father, male_name_of_mother, male_parish, male_diocese | Male … | |
| male_date_of_birth, male_date_of_baptism (date) | | |
| male_place_of_baptism | **Confirmation date** | repurposed; prefill `parishioner.confirmation_date` |
| female_* (same 10 fields) | Female … | `female_place_of_baptism` = Confirmation date |
| minister | Minister | |
| date_of_betrothal (date) | Date of betrothal | list date filter |
| from_other_parish | **Place of Betrothal** | |
| witness_1, witness_2 (text) | "Witness 1 (Diocese,Parish, House Name, Name of Father, Name)" | |
| banns_1 | **Date of Banns** | |
| banns_2 | **Proposed Marriage Place** | |
| banns_3 | **Proposed Marriage Date** | free text |
| details_of_permission | Details of permission | dispensation text |
| book_no, book_page_no | | |
| male_reg_id, female_reg_id | | → parishioner.id (0 if outsider) |
| vicar, remarks | | |

Three entry modes (`betrothal_register_new(sel, fld, type)`):
1. From list (no member): blank full form.
2. From member "Betrothal register → New Entry" (type 0): full form; the member's side (male if `female='0'`, else female) is prefilled from parishioner + family; the other side blank with dates `01/01/1000`; `male_reg_id`/`female_reg_id` = member id.
3. From member "NOC For Betrothal (Form A)" (type 2): reduced form (view3 for a man / view4 for a woman) showing only registration_no, own-side fields, date_of_betrothal ("Proposed"), from_other_parish (place), own reg id, remarks; all other fields hidden. After insert the popup offers "NOC For Betrothal (FORM A) Certificate issue" with cert_id **6** (man) or **60** (woman).

After a full insert the popup offers "Betrothal Certificate – Form B" (cert 7) and "NOC For Marriage – Form C" (cert 8). List: # · "Registration no, Name" (= `* regno` / `Male Name: civil (baptism)` / `Female Name: …`) · Date of betrothal · links Form A Male (6), * Female (60), Form B (7), Form C (8).

### 2.6 Marriage Register — `marriage_register` (1 808 rows; groom linked in 713, bride in 1 672)

| Column | UI label | Notes |
|---|---|---|
| registration_no | Registration no | `n/yyyy` |
| family_sl_no (int) | Family sl no | default 0 |
| bridegroom_house_name, _baptism_name, _civil_name, _name_of_father, _name_of_mother, _parish, _diocese | Bridegroom … | |
| bridegroom_date_of_birth, bridegroom_baptism_date (date) | | |
| bride_* (same) | Bride … | |
| blessed_by | Blessed by | printed as "Minister" |
| vicar_name | Vicar name | |
| celebrants | Celebrants | |
| date_of_marriage (date) | Date of marriage | prefill `parishioner.marriage_date`; list date filter |
| place_of_marriage | Place of marriage | |
| witness_1, witness_2 (text) | Witness 1 / 2 | |
| remarks | | |
| male_reg_id, female_reg_id | | → parishioner.id |
| book_no, book_page_no | | |
| from_other_parish | From other parish | |
| date_of_betrothal (date) | Date of betrothal | default 01/01/1000 |
| male_family_id, female_family_id | | → family.id of each side (pre-marriage family) |
| conversion | Conversion | free text |

Form order: id, registration_no, groom block, bride block, blessed_by, vicar_name, celebrants, date_of_marriage, place_of_marriage, witness 1/2, remarks, male/female reg id, book, page, family_sl_no, from_other_parish, date_of_betrothal, male/female family id, conversion. Entry from member prefills the member's side (groom if male) and sets its `*_reg_id` and `*_family_id`. List: # · "Registration no, Name" (`* regno` / `Bridegroom: civil (bapt)` / `Bride: …`) · Date of marriage · links Form D (9), Civil (90), Form E (10). Details-by-member uses `male_reg_id`/`female_reg_id`.

Side effects: **none** (no update of `parishioner.married/marriage_date/status/family_id`; the bride is not moved). Parishioner status value `Married` exists (8 rows) but is set manually.

### 2.7 Death Register — `death_register` (70 rows; book_no=1 for 16)

| Column | UI label | Notes |
|---|---|---|
| registration_no | Registration no | `n/yyyy` (61 rows) — duplicates exist |
| house_name, baptism_name, civil_name, male | | |
| name_of_father, name_of_mother | | |
| name_of_husband_or_wife | Name of husband or wife | |
| parish, diocese, date_of_birth | | |
| minister | Minister | |
| death_cause | Death cause | |
| date_of_death (date) | Date of death | default today; list filter |
| date_of_funeral (date) | Date of funeral | default today |
| from_other_parish | From other parish | **bool** (Yes/No) |
| book_no, book_page_no | | |
| death_place | **Funeral place** | printed "Place of Funeral" |
| vicar, reg_id, family_id, remarks | | |

List: # · Registration no · "Name, House name" (`civil(baptism)` / house / Certificate link) · Date of death. Side effect: **none** (parishioner `status='Deceased'` and `death_details` are maintained manually on the member). Certificate: Death (17).

### 2.8 Family Tomb Register — `family_tomb_register` (0 rows) + `family_tomb_register_photo(id, image, doc_type)`

| Column | UI label |
|---|---|
| family_name | Family name |
| registration_no | **Order No.** (link opens `orders_details2(regno)` – the Orders module) |
| registration_date (date) | Registration date (default today) |
| type | **Tomb No.** |
| family_id | Family Id |
| fee_paid_by | Fee paid by |
| ownership_fee_paid (float) | Ownership fee paid |
| paid_on (date) | Paid on (default today) |
| burial_details (text) | Burial details |
| members_to_be_buried (text) | Members to be buried |
| remarks | Remarks |

List: # · Registration date · Order No. · Family name (family_id → family details) · Tomb No. Photo upload/view in edit/details. No certificate.

### 2.9 Transfer Register — `transfer_register` (15 rows)

| Column | UI label | Notes |
|---|---|---|
| registration_no | Registration no | |
| family_name | Family name | prefill family.family_name |
| head_of_family | Head of family | prefill family.head_person |
| members_name (text) | Members name | prefill: comma list `name(baptismal_name), ` of `parishioner WHERE status='transfer' AND family_id=…` |
| family_id | Family id | |
| date_of_transfer (date) | Date of transfer | default today |
| to_parish, from_parish, ward, from_diocese, to_diocese | | ward prefill = family.ward_no |
| remarks, book_page_no, book_no | | |

Entry: Family detail → "Transfer" (`transfer_register_new(family_id,…)`). Members to be transferred must have been given status `transfer` beforehand on the member record (status values in use: '', `transfer` 47, `transfered` 122, `Deceased` 137, `Married` 8; UI list also offers `temp_transfer`). No side effects on family/parishioner. List: # · Registration no · Family name · Head of family · Date of transfer · Certificate (cert 14, register_id = transfer id, parishioner_id = family_id).

### 2.10 Registers menu page
See §1. `registers`/`registers_c` CGI: tiles only; no SQL except audit.

### 2.11 Parishioner → register sync (only cross-table writes)
Buttons on member edit (only when member id>0):
```sql
UPDATE baptism_register SET baptism_name=:baptismal_name, pet_name=:name, name_of_father=:name_father, name_of_mother=:name_mother,
  date_of_birth=:dob, date_of_baptism=:baptism_date, confirmation_date=:confirmation_date, family_id=:family_id WHERE reg_id=:pid;
UPDATE confirmation_register SET baptism_name, civil_name=name, date_of_confirmation=confirmation_date, name_of_father, name_of_mother,
  date_of_birth, date_of_baptism, family_id WHERE reg_id=:pid;
UPDATE holy_communion_register SET baptism_name, surname=name, name_of_father, name_of_mother, date_of_baptism, family_id, pet_name=name,
  date_of_holy_communion=holy_eucharist_details WHERE reg_id=:pid;
UPDATE betrothal_register SET male_* (or female_*) baptism_name, civil_name, father, mother, date_of_birth, date_of_baptism WHERE male_reg_id (female_reg_id)=:pid;
UPDATE marriage_register SET bridegroom_* (or bride_*) …, male_family_id (female_family_id) WHERE male_reg_id (female_reg_id)=:pid;
```
"Update with Registers" runs the parishioner update then all five with timeouts.

---

## 3. Certificate Issue — `certificate_issue` (2 022 rows)

| Column | Type | UI label | Meaning |
|---|---|---|---|
| id | int | Id | **printed as Certificate No.** (random 13 digits since 2024; 1…966 in old app) |
| parish_id | int | | |
| name | varchar(350) | Name | person name as printed in list (e.g. `civil (baptism)`; for couples `groom civil (bapt),bride civil (bapt)`) |
| house_name | varchar(350) | House name | family name; used as FAMILY_NAME in parishioner-based certificates |
| certificate_name | varchar(300) | Certificate name | display text |
| register_id | varchar(300) | Register id | id of the source row (see §4.1) |
| parishioner_id | varchar(300) | Parishioner id | related parishioner/family id; 0 or `NaN` when unknown (Form C always stores `NaN` – bug) |
| issue_date | date | Issue date | default today; printed "Date: 05 Jan 2026" |
| signed_by | varchar(300) | Signed by | default `Fr.` + typed priest name; printed under the date line (right column) |
| received_by | varchar(350) | Received by | (old app: "To Address") – not printed |
| cert_id | int | Cert id | certificate type (§4.1) |
| issued_by | varchar(200) | Issued by | select **Vicar / Asst. Vicar / blank** (default Vicar); printed right of "Seal" |
| name_malayalam | varchar(200) | Name malayalam | never filled, not printed |
| remarks | text | Remarks (old: "From / Remarks") | not printed |

Issue flow: every "Certificate" link calls `certificate_issue_new(register_id, parishioner_id, name, family, cert_id, cert_name)` → form "Certificate Issue" (fields: Name, House name, Register id, Issued by + select, Signed by, Certificate name + type select (sets cert_id & name), Cert id, Parishioner id, Issue date, Received by, Remarks, Name malayalam) → INSERT → popup "View Certificate" → RTF download. Re-printing: Certificates list → click the certificate name → `certificate_view(cert_id, register_id, id)` re-reads current register data (so a reprint reflects later edits). Each issue = new row; no duplicate check, no per-year numbering.

List (`#certificate_issue`, default `ORDER BY id DESC` – effectively random order because ids are random): # (edit) · Name (details) · House name · Date · Certificate name (link = print). Search/filter by any column incl. cert_id and parishioner_id.

Type select (current SPA and CGI): 1 Birth, 2 Baptism, 3 Initiation, 4 Confirmation, 5 Holy Communion, 6 NOC For Betrothal (Form A), 7 Betrothal (Form B), 8 Noc For Marriage (Form C), 9 Marriage (Form D), 10 To Marriage Register (Form E), 11 Marriage Cert. civil, 12 Eligibility to be Godparent, 13 Conduct, 14 Parish Transfer Certificate, 15 Parishioner Certificate, 16 Community, 17 Death, 18 Cert.Form, 19 Athmasthithi, 20 Pre marriage Course. Hidden ids used by links: **60** (Form A for the woman) and **90** (Marriage Certificate Civil). Note: picking 11 in the dropdown prints a confirmation-style layout (bug) – the working civil certificate is 90.

### 3.1 printing_setup / signed / hpdf
* `printing_setup(id, emblum bool, letter_pad bool, vertical_space int, margin int, border bool, landscape bool, pdf bool, font varchar, other varchar)` – 1 row (emblem off, letter-pad on, vertical_space 6, margin 0, no border, portrait, pdf off, font "halvet"). Only referenced by the generic XML export/sync programs (`opr_status`, `xml_data_c`, `xml_import_c`); **not read by the certificate generator**. Rebuild should implement these options properly (letterhead on/off, emblem, top offset, margin, border, orientation, font).
* `signed(id)` – empty, unused (intended signatory table). Signatory is the free-text `certificate_issue.signed_by`.
* `hpdf_draw.h` – generic libharu shape helper (LINE, LINE_S, TRIANGLE, QBOX, BOX…) used by list/chart PDF export, not certificates.
* `certificate_view(cert,val,certno,lp,a5)` accepts letter-pad / A5 flags but they are ignored.

---

## 4. Certificates

### 4.1 cert_id meaning, data source, stored ids

| cert_id (current) | Name stored by current app | Source table (read by `register_id`) | parishioner_id stored | Old app (2015-2020) cert_id of same type |
|---|---|---|---|---|
| 1 | (Birth) | baptism_register.id | reg_id | 0 "Birth" |
| 2 | Baptisam Certificate | baptism_register.id | baptism.reg_id | 2 "Baptism" |
| 3 | Initiation | – (calls undefined `record_initiation`) | | – |
| 4 | Confirmation Certificate | confirmation_register.id | reg_id | 3 |
| 5 | Holy Communion Certificate | holy_communion_register.id | reg_id | 16 |
| 6 | NOC For Betrothal (Form A) – man | betrothal_register.id | male_reg_id | 5 |
| 60 | NOC For Betrothal (Form A) – woman | betrothal_register.id | female_reg_id | 5 |
| 7 | Betrothal (Form B) | betrothal_register.id | female_reg_id | 6 |
| 8 | Marriage (Form C) [= NOC for marriage] | betrothal_register.id | `NaN` (bug) | 7 |
| 9 | Marriage (Form D) | marriage_register.id | female_reg_id | 8 |
| 10 | Marriage (Form E) | marriage_register.id | `NaN` | 15 |
| 90 | Marriage Certificate Civil | marriage_register.id | female_reg_id | 14 |
| 11 | (dropdown "Marriage Cert. civil") | confirmation_register (bug) | | – |
| 12 | God Parent Certificate | parishioner.id | parishioner.id | 9 |
| 13 | Conduct Certificate | parishioner.id | parishioner.id | 10 |
| 14 | Transfer Certificate | transfer_register.id | family_id | 11 |
| 15 | Parishioner Certificate | parishioner.id | parishioner.id | 12 |
| 16 | Community Certificate | parishioner.id | parishioner.id | 13 |
| 17 | Death Certificate | death_register.id | reg_id | 4 |
| 18 | Cert.Form | – (empty function) | | – |
| 19 | Aalmasthithi Certificate | family.id | family.id | – |
| 20 | Pre marriage Course | parishioner.id | parishioner.id | 17 |

**Migration rule:** rows with `id <= 966` / issue_date ≤ 2020 use the old mapping (last column); old names carry a ` (n)` suffix. Rows from 2024 on use the current mapping.

### 4.2 Common page layout (all RTF certificates)
* Page: A4/Letter default of RTF viewer, portrait. Margins: left 1.0 in (1440 tw), right 0.5 in, **top 1.69 in (2440 tw, blank for pre-printed letterhead)**, bottom 0.5 in. Font Times New Roman 12 pt; title 17 pt centred (some boxed/bordered); "Certificate No: <id>" centred 9–12 pt.
* Data rows: borderless two-column table, label column 0–2.8 in (`cellx4000`), value column to 6.9 in. Two-party certificates use a three-column table: label | BRIDEGROOM | BRIDE (cells 2.8 in / 2.1 in / 2.1 in).
* Footer (`rtf_end`): blank line, then row: `Date: dd Mon yyyy` (left, issue_date; months Jan Feb Mar Apr May Jun July Aug Sept Oct Nov Dec) | (blank) | `<signed_by>` (right). Next row: (blank) | `Seal` | `<issued_by>` (e.g. "Vicar").
* `01/01/1000` dates print blank. Gender text: `Male`/`Female` from `male` (or parishioner `female`).
* File name: `<prefix>_cert_<certNo>.rtf`.

Below `{…}` = field. Rows are in printed order.

### 4.3 Baptism certificate (cert 2) — `baptism_cert_<no>.rtf`
Title **CERTIFICATE OF BAPTISM**; `Certificate No: {id}`.
Rows: Registration No. {registration_no} · Family Name {house_name} · Baptismal Name {baptism_name} · Civil Name {pet_name} · Male / Female · Name of Father · Name of Mother · Parish · Diocese · Place of Birth · Date of Birth · Place of Baptism {baptised_at} · Date of Baptism · Date of Confirmation {confirmation_date} · Godfather :Name, Parish, Family {name_housename_of_godfather} · Godmother :Name, Parish, Family · Baptized By {baptised_by}.
Text: "Certified that above facts are the true copies of the entry in the Baptism Register kept in the Church." Footer (date, signatory, Seal, issued_by). Remarks/marginal notes are NOT printed (rebuild should consider printing remarks – canon law requires marginal notes of marriage etc.).

### 4.4 Birth certificate (cert 1) — `baptism_cert_<no>.rtf`
Title **CERTIFICATE OF BIRTH**; Certificate No (9 pt). Rows: Registration No. · Name {pet_name} · Family Name · Baptismal Name · Male/Female · Name of Father · Name of Mother · Place of Birth · Date of Birth. Text "Certified that above facts are the true copies of the entry in the Register kept in the Church." **No date/signature footer** (legacy omission).

### 4.5 Confirmation certificate (cert 4) — `confirmation_cert_<no>.rtf`
Title **CERTIFICATE OF CONFIRMATION** (bordered); `Certificate No: {id}`. Rows: Registration No · Family Name · Baptismal Name · Civil Name · Male / Female · Name of Father · Name of Mother · Parish · Diocese {celebrant} · Date of Birth · Date of Baptism · Date of Confirmation · Godfather / Godmother {name_of_godfather_mother} · Place of Confirmation · Minister. Text: "Certified that above facts are the true copies of the entry in the Confirmation Register kept in the Church." Footer.

### 4.6 Holy Communion certificate (cert 5) — `holy_communion_cert_<no>.rtf`
Title **CERTIFICATE OF HOLY COMMUNION**. Rows: Registration No · Family Name · Baptismal Name · Civil Name {pet_name} · Male / Female · Name of Father · Name of Mother · Parish · Diocese · Date of Baptism · Date of Holy Communion · Place of Holy Communion {from_other_parish} · Minister {communion_given_by}. Text: "Certified that above facts are the true copies of the entry in the Holy Communion Register kept in the Church." Footer.

### 4.7 NOC for Betrothal – Form A (cert 6 = man, 60 = woman) — `form_A_cert_<no>.rtf`
Title **NOC FOR BETROTHAL - FORM A**; Certificate No. Paragraph (indented first line): "There is no objection in admitting the following person for betrothal. Kindly inform the betrothal details and dates of banns". Rows (party = male_* for 6, female_* for 60): Registration No · Family Name {house_name} · Baptismal Name · Civil Name · Male / Female (fixed "Male"/"Female") · Name of Father · Name of Mother · Parish · Diocese · Date of Birth · Date of Baptism · Confirmation Date {*_place_of_baptism} · Proposed Date of Betrothal {date_of_betrothal} · Place of Betrothal {from_other_parish} · Dispensation/Permission if any {details_of_permission} · Remarks. Footer.
(An unused variant `form_a_report_rtf` builds Form A directly from a parishioner with Parish/Diocese = configured values and blank proposed date.)

### 4.8 Certificate of Betrothal – Form B (cert 7) — `form_B_cert_<no>.rtf`
Title **CERTIFICATE OF BETROTHAL - FORM B**; Certificate No. Paragraph: "Certified that following facts are the true copies of the entry in the Betrothal Register kept in the Church." Row: Registration No. Then 3-col table header `| BRIDEGROOM | BRIDE`: House Name · Baptismal Name · Official Name {civil_name} · Date of Birth · Date of Baptism · Name of Father · Name of Mother · Parish · Diocese. Then rows: Date of Betrothal · Place of Betrothal {from_other_parish} · Minister · Witnesses 1 · Witnesses 2 · Date of Banns {banns_1} · Proposed Marriage Place {banns_2} · Proposed Marriage Date {banns_3} · Details of permission · Remarks. Footer.

### 4.9 NOC for Marriage – Form C (cert 8) — `form_C_cert_<no>.rtf` (source: betrothal_register)
Title **NOC FOR MARRIAGE - FORM C**. Paragraph: "There is no impediment known and no objection for celebration of marriage." Registration No. 3-col (bold header) BRIDEGROOM/BRIDE: House Name · Baptismal Name · Official Name · Date of Birth · Date of Baptism · Date of Confirmation {*_place_of_baptism} · Name of Father · Name of Mother · Parish · Diocese. Rows: Proposed Marriage Place {banns_2} · Proposed Marriage Date {banns_3} · Details of permission/dispensation if any · Remarks. Footer.

### 4.10 Certificate of Marriage – Form D (cert 9) — `form_D_cert_<no>.rtf`
Title **CERTIFICATE OF MARRIAGE - FORM D**; Certificate No. Registration No. 3-col BRIDEGROOM/BRIDE: House Name · Baptismal Name · Official Name · Date of Birth · Date of Baptism · Date of Confirmation (looked up live from `parishioner.confirmation_date` of male_reg_id / female_reg_id) · Name of Father · Name of Mother · Parish · Diocese. Rows: Date of Marriage · Place of Marriage · Minister {blessed_by} · Witnesses 1 · Witnesses 2 · Remarks. Text: "Certified that above facts are the true copies of the entry in the Marriage Register kept in the Church." Footer.

### 4.11 Marriage Register Entry Confirmed – Form E (cert 10) — `form_E_cert_<no>.rtf`
Title **MARRIAGE REGISTER ENTRY CONFIRMED - FORM E** (sent back to the parish that issued Form C). Same body as Form D without the Remarks row; same certification sentence; footer.

### 4.12 Certificate of Marriage (civil purposes) (cert 90) — `form_civil_cert_<no>.rtf`
Title **CERTIFICATE OF MARRIAGE**; Certificate No (10 pt). Registration No. 3-col BRIDEGROOM/BRIDE: House Name · Baptismal Name · Official Name · Name of Father · Name of Mother · Parish · Diocese (no dates of birth/baptism). Rows: Date of Marriage · Place of Marriage · Minister · Witnesses 1 · Witnesses 2. Same certification sentence; footer.

### 4.13 Eligibility to be God-parent (cert 12) — `god_parent_cert_<no>.rtf`
Title **ELIGIBILITY CERTIFICATE TO BE GODFATHER** (or **GODMOTHER** if parishioner.female='1'). Certificate No. Paragraph: "This is to certify that there is no objection to admit {parishioner.name} ({baptismal_name}), {certificate_issue.house_name} of this parish to be god{father|mother} in the sacrament of Holy Baptism." Footer.

### 4.14 Conduct (cert 13) — `conduct_cert_<no>.rtf`
Title **CERTIFICATE OF CONDUCT**. Centred paragraph: "This is to certify that {name} ({baptismal_name}), {house_name} {Son|Daughter} of {name_father} and {name_mother} is a member of this parish and to the best of my knowledge and belief, {his|her} conduct is good." Footer.

### 4.15 Parishioner (cert 15) — `parishioner_cert_<no>.rtf`
Title **PARISHIONER CERTIFICATE**. "This is to certify that {name} ({baptismal_name}), {house_name} {Son|Daughter} of {name_father} and {name_mother} is a member of this parish community." Footer.

### 4.16 Community (cert 16) — `community_cert_<no>.rtf`
Title **COMMUNITY CERTIFICATE**. "This is to certify that {name} ({baptismal_name}), {house_name} {Son|Daughter} of {name_father} and {name_mother} is a member of this parish community which belongs to Kothamangalam diocese under Syro Malabar Catholic Church." (diocese and rite are hard-coded – parameterise: `{DIOCESE} diocese under {rite} Catholic Church`). Footer.

### 4.17 Death (cert 17) — `death_cert_<no>.rtf`
Title **CERTIFICATE OF DEATH**; Certificate No. Paragraph: "This is to certify that the following information has been taken from the Death Register maintained in the office of this parish." Rows: Registration No. · Family Name · Baptismal Name · Civil Name · Male / Female · Name of Father · Name of Mother · Name of Husband/Wife · Parish · Diocese · Date of Birth · Date of Death · Date of Funeral · Place of Funeral {death_place}. Footer. (Cause of death, minister not printed.)

### 4.18 Transfer (cert 14) — `athmasthithi_cert_<no>.rtf` (sic)
Title **TRANSFER CERTIFICATE**; Certificate No (9 pt). Justified letter: "Dear Rev. Father, {head_of_family} ({family_name}) and family of this parish would like to be enrolled in your parish. Here by I recommend their request for the same and there is no objection in accepting the family in your parish. The details given below are the extract from the register maintained in this church." Then the family block (as §4.19 rows, ward shown as `ward_no/house_no`) and the **Members** section for members with `status='transfer'` (member block as §4.19). Footer. (to_parish/to_diocese are not printed – should be, as addressee.)

### 4.19 Aalmasthithi (family status) certificate (cert 19) — `athmasthithi_cert_<no>.rtf`
Most-issued certificate (774). Issued from Family detail. Title **AALMASTHITHI CERTIFICATE**; Certificate No. Family rows: Aalmasthithi No {family.family_no} · Aalmasthithi Book/Page {athmasthithi_book}/{athmasthithi_page} · Ward/House No. {ward_no}. {parish_ward.ward_name}/{house_no} · Family Name · Head of Family {head_person} · Head person's Father · Head person's Mother · Wife/Husband Details (Name, Diocese,Parish, House Name, father-Mother) {head_person_wife_details} · Place · Address · Phone No. · Residing From, and Date {residing_from} · Notes.
Then heading **Members** and, for each parishioner of the family with `status=''` ordered by `sort_order`: heading `MEMBER n`; rows Name · Family Position · Phone No. E-mail {phone_no} · Pious Asso.Membership {religious_details} · Religious Study · Education · Blood group · Occupation; then sub-blocks pulled from registers by `reg_id = member.id`:
* `BAPTISM RECORDS`: Registration No, Family Name, Baptismal Name, Civil Name, Male / Female, Name of Father, Name of Mother, Parish, Diocese, Place of Birth, Date of Birth, Place of Baptism, Date of Baptism, Godfather :Name, Parish, Family, Godmother :…, Baptised By.
* `CONFIRMATION RECORDS`: Registration No., Date of Confirmation, Place of Confirmation, Minister, Godfather ,Mother.
* `H. COMMUNION RECORDS`: Registration No., Date of Holy Communion, Place of Holy Communion, Minister.
* `MARRIAGE RECORDS` (by male_reg_id or female_reg_id per gender): Registration No; BRIDEGROOM/BRIDE table (House Name, Baptismal Name, Official Name, Date of Birth, Date of Baptism, Date of Confirmation, Name of Father, Name of Mother, Parish, Diocese); Date of Marriage, Place of Marriage, Minister, Witnesses 1, Witnesses 2.
* a horizontal rule after each member.
Footer. (Legacy builds this with many async queries appended in arrival order – rebuild must assemble deterministically.)

### 4.20 Pre-marriage course application (cert 20) — `pre_marriage_c_cert_<no>.rtf`
Boxed title **Application for Marriage Preparation Course**; Certificate No. Paragraph: "There is no objection in admitting the following person for marriage preparation course. Kindly issue a certificate for the course conducted by your institution ." Rows: Name · Baptismal Name · Family Name {certificate_issue.house_name} · Male/Female · Name of Father · Name of Mother · Date of Birth · Date of Baptism · Parish {configured PARISH} · Diocese {configured DIOCESE} · Place {parishioner.place}. Footer.

### 4.21 Broken/placeholder types
3 Initiation (JS error), 11 "Marriage Cert. civil" from dropdown (prints confirmation layout without header), 18 Cert.Form (empty). Old app also had a "Pre Marriage Course" (17) and "To Marriage Register (Form E)" (15). Malayalam: there is a `name_malayalam` field and the family table has `family_name_malayalam`, but no certificate prints Malayalam text.

---

## 5. Recommendations for the rebuild (derived)
* Keep free-text `registration_no` but offer auto-suggest `next seq/<year of sacrament>` per register (max existing seq for that year + 1), with uniqueness warning (duplicates exist today).
* Proper FK columns (`parishioner_id`, `family_id`, `groom_parishioner_id`, `bride_parishioner_id`) instead of `reg_id`; rename repurposed columns (betrothal `*_place_of_baptism`→`*_confirmation_date`, `banns_1..3`, HC `from_other_parish`→`place_of_communion`, confirmation `celebrant`→`diocese`, death `death_place`→`funeral_place`).
* Optional (confirm with users) side effects: marriage → set `parishioner.married/marriage_date`; death → set status `Deceased`; baptism of a new child → create parishioner. Legacy did none of these.
* Sequential, human-readable certificate numbers (e.g. `CERT/2026/0001`), keep legacy ids as `legacy_no`.
* Certificate templates as HTML/PDF honouring `printing_setup` (letterhead, emblem, top offset, margins, border, orientation, font) and a signatory master (`signed`).

## 6. Open questions
1. Should registration numbers become auto-generated per year, and per register book (`book_no`)? Is `Copy` a meaningful status (copy received from another parish)?
2. Should the new system perform the side effects listed in §5 (status/marriage/death/bride's family move) or keep the legacy manual approach?
3. Old certificate rows (2015-2020) use a different cert_id mapping; confirm that migration should remap them per §4.1.
4. Is Form E (cert 10) still used? Its parishioner_id is never stored correctly.
5. Should certificates print register remarks / marginal notes (marriage noted on baptism certificate), book/page, and the destination parish (Transfer, Form A/C)?
6. Required wording in Malayalam or bilingual certificates? Diocese/rite text of Community certificate must be configurable.
7. Christian Initiation Register (0 rows) and Family Tomb Register (0 rows): build now or defer? Is a printed initiation certificate wanted?
8. Letterhead/emblem/seal images: pre-printed paper (current practice, 1.7 in top margin) or generated?
9. Signatory: free text today (many spelling variants); introduce a priest master with default per role (Vicar / Asst. Vicar)?
10. Aalmasthithi certificate: should it include deceased/transferred members (legacy: only `status=''`)?
