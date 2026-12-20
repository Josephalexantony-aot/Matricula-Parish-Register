# Certificates — templates and legacy import

Spec: `docs/legacy/02-registers-certificates.md` §3–§4. Types: `api/Certificates/CertificateTypes.cs`.
Data: `GET /api/certificates/{id}` returns the bundle `{ certificate, type, parish, source, linked, person, family, members }`, read live
(a reprint shows later corrections, as in the old system).

## Templates (`web/src/certificates/`)

`pages/CertificatePrint.tsx` (route `/certificates/:id/print`) loads the bundle and renders `templates[typeKey]` (`certificates/index.ts`).
Every template gets `b` (bundle) and `s` (= `b.source`, the record it was issued from).

| TypeKey | File | Source module | Notes |
|---|---|---|---|
| baptism | baptism.tsx | baptisms | §4.3 |
| birth | birth.tsx | baptisms | §4.4; **now with the normal footer** |
| communion | communion.tsx | communions | §4.6 |
| confirmation | confirmation.tsx | confirmations | §4.5, boxed title |
| nocBetrothal | nocBetrothal.tsx | betrothals | §4.7; party = `certificate.party` (Groom/Bride) |
| betrothal | betrothal.tsx | betrothals | §4.8 Form B |
| nocMarriage | nocMarriage.tsx | betrothals | §4.9 Form C |
| marriage | marriage.tsx | marriages | §4.10 Form D; confirmation dates from `linked.groomParishionerId/brideParishionerId.confirmationDate` |
| marriageConfirmed | marriageConfirmed.tsx | marriages | §4.11 Form E = Form D without Remarks |
| marriageCivil | marriageCivil.tsx | marriages | §4.12 |
| death | death.tsx | deaths | §4.17 |
| transfer | transfer.tsx | transfers | §4.18; **destination parish/diocese printed as addressee**; members = `members` (TransferredOut) |
| aalmasthithi | aalmasthithi.tsx | families | §4.19; members = `members` (Active) with their register entries |
| godparent | godparent.tsx | parishioners | §4.13; GODFATHER/GODMOTHER by sex |
| conduct | conduct.tsx | parishioners | §4.14 |
| parishioner | parishioner.tsx | parishioners | §4.15 |
| community | community.tsx | parishioners | §4.16; **diocese and rite from Parish settings** ("… which belongs to {Diocese} diocese under {Rite} Catholic Church") |
| preMarriage | preMarriage.tsx | parishioners | §4.20; Parish/Diocese from settings |

Shared: `layout.tsx` (A4 sheet, letterhead, title, "Certificate No:", label/value `Rows`, `PartyTable` BRIDEGROOM | BRIDE, `Certified`
sentence, footer "Date: dd Mon yyyy" | signed by, then Seal | issued-by), `couple.tsx` (groom/bride field helpers), `person.tsx`
(wording of the parishioner certificates), `family.tsx` (family and member blocks).

### Field mapping (legacy → new keys)
Legacy repurposed columns are printed under their legacy labels: HC `from_other_parish` → `placeOfCommunion`; confirmation `celebrant`
→ `diocese`; betrothal `*_place_of_baptism` → `groomConfirmationDate`/`brideConfirmationDate`, `from_other_parish` → `placeOfBetrothal`,
`banns_1/2/3` → `dateOfBanns`/`proposedMarriagePlace`/`proposedMarriageDate`, `details_of_permission` → `permissionDetails`; marriage
`blessed_by` → `blessedBy` ("Minister"); death `death_place` → `funeralPlace`; baptism `pet_name` → `petName`, `confirmation_date` →
`confirmationInfo`; family `athmasthithi_book/page` → `registerBookNo/registerPageNo`, `head_person_wife_details` → `headSpouseDetails`;
parishioner `religious_details` → `piousAssociations`.

### Decisions
* Number printed: the new `SerialNo`. For imported rows the toolbar shows "Reprint of certificate No. {legacyId} originally issued by the old system".
* Dates print as `dd Mon yyyy` (standard 3-letter months); empty, placeholder (year 1000) dates print blank; free-text dates in
  `dd/mm/yyyy` are formatted, other text is printed as entered.
* Empty values print as blank rows (as in the legacy RTF), so the layout is the same for every certificate of a type.
* Settings: `PrintLetterhead` → heading (church, parish, place/address, forane, diocese, phone); otherwise `LetterheadTopMarginMm`
  of blank paper at the top (measured from the paper edge). `CertificateBorder` → double border. Page margins come from an
  `@page` rule in `layout.tsx` (12/13/12/22 mm), so long certificates (Aalmasthithi) flow over several pages with margins.
* The sheet always uses white paper / black ink (independent of the app theme); Malayalam names use Nirmala UI / Noto Sans Malayalam.
* Wording is the legacy text except two spelling fixes: "Here by" → "Hereby" (Transfer), "institution ." → "institution." (pre-marriage).
* Unprintable: `typeKey` without a template (e.g. `legacy`) or a missing source record → message instead of the sheet; Print disabled.
* Ward on the Aalmasthithi certificate prints the ward name (`wardIdTitle`); the bundle does not carry the ward number.

## Legacy import (`api/Import/LegacyImporter.Certificates.cs`)

* Order and numbering: rows sorted by issue date, then id; `SerialNo` = 1…n; legacy id kept in `LegacyId`.
* Type: by **name** first (both programs stored it; " (n)" suffix removed), else by `cert_id` — old numbering for rows with id ≤ 966
  (2015–2020 program), current numbering for later rows. Name wins when they disagree (counted in the notes).
* `CertificateType` = standard name from `CertificateTypes`; unmapped/broken types (Initiation, Cert.Form, current cert_id 3/11/18,
  unknown names) → `TypeKey = "legacy"`, original name kept, warning.

| TypeKey | current cert_id | old cert_id | Source lookup (register_id, else parishioner_id) |
|---|---|---|---|
| birth | 1 | 0 | `_baptisms`, else the person's baptism |
| baptism | 2 | 2 | `_baptisms`, else the person's baptism |
| confirmation | 4 | 3 | `_confirmations`, else by person |
| communion | 5 | 16 | `_communions`, else by person |
| nocBetrothal | 6 (man), 60 (woman) | 5 | `_betrothals`, else by person; Party see below |
| betrothal | 7 | 6 | `_betrothals` |
| nocMarriage | 8 | 7 | `_betrothals` |
| marriage | 9 | 8 | `_marriages`, else by groom/bride person |
| marriageConfirmed | 10 | 15 | `_marriages` |
| marriageCivil | 90 | 14 | `_marriages` |
| godparent | 12 | 9 | `_people` |
| conduct | 13 | 10 | `_people` |
| transfer | 14 | 11 | `_transfers`, else latest transfer of the family in parishioner_id |
| parishioner | 15 | 12 | `_people` |
| community | 16 | 13 | `_people` |
| death | 17 | 4 | `_deaths`, else by person |
| aalmasthithi | 19 | – | `_families` (register_id, then parishioner_id; a member id → their family) |
| preMarriage | 20 | 17 | `_people` |

The old program usually stored `register_id = 0` and only the person, hence the "else by person" fallbacks (latest entry of that person).
Form A party: cert 6 → Groom, 60 → Bride; old rows: the side whose parishioner was stored, else the side whose name matches the
certificate's name, else the only side filled in / the only side that is a parishioner here, else the person's sex.
ParishionerId/FamilyId come from the source record (for couples: the party, or the bride as the legacy did), else from the stored person.
Rows whose source cannot be found keep their type but have no `SourceId` (warning "Certificate source not found"; the print page explains).

Result on the test snapshot: 2 022 rows, 0 `legacy`, 44 without a source record, 0 ambiguous Form A.
