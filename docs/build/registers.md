# Sacrament registers — developer note

Spec: `docs/legacy/02-registers-certificates.md` §1–2, 5, 6.

## Files
- `api/Data/Entities.Registers.cs` — entities (`IRegisterEntry` = has `RegistrationNo`).
- `api/Modules/Catalog.Registers.cs` — module definitions, shared rules, `RegisterNumbers` helper.
- `api/Import/LegacyImporter.Registers.cs` — legacy import (`ImportRegisters`).
- `api/Endpoints/RegisterEndpoints.cs` — prefill + "registers of a person/family" (`app.MapRegisters()`).

## Modules (Menu "Registers", legacy order)
| Order | Key | Entity | Legacy table | Main date (default sort, desc) |
|---|---|---|---|---|
| 110 | initiations | InitiationRecord | initiation_register | DateOfBaptism |
| 120 | baptisms | BaptismRecord | baptism_register | DateOfBaptism |
| 130 | communions | HolyCommunionRecord | holy_communion_register | DateOfCommunion |
| 140 | confirmations | ConfirmationRecord | confirmation_register | DateOfConfirmation |
| 150 | betrothals | BetrothalRecord | betrothal_register | DateOfBetrothal |
| 160 | marriages | MarriageRecord | marriage_register | DateOfMarriage |
| 170 | deaths | DeathRecord | death_register | DateOfDeath |
| 180 | tombs | FamilyTombRecord | family_tomb_register | RegistrationDate |
| 190 | transfers | TransferRecord | transfer_register | DateOfTransfer |

Links are plain `Guid?` columns shown as Reference fields: `ParishionerId`/`FamilyId`; two-party registers have
`GroomParishionerId`, `GroomFamilyId`, `BrideParishionerId`, `BrideFamilyId`. (BaptismRecord keeps its existing
`Parishioner` navigation, configured in the DbContext; `FamilyId` was added.)

`Title` (read-only, set on save and on import) is the list/picker title: "Civil (Baptism)" for one-person
registers, "Groom & Bride" for betrothal/marriage (one-sided NOC entries show only the filled party).

## Renamed legacy columns (spec §5)
- communion: `from_other_parish` → PlaceOfCommunion, `communion_given_by` → Minister, `surname`/`pet_name` → CivilName
  (if they differ, the surname is appended to Remarks).
- confirmation: `celebrant` → Diocese, `name_of_godfather_mother` → Godparent.
- betrothal: `*_place_of_baptism` → *ConfirmationDate (text). Older rows still held a place there: the importer puts
  non-date text into *PlaceOfBaptism. `banns_1/2/3` → DateOfBanns / ProposedMarriagePlace / ProposedMarriageDate (text);
  `from_other_parish` → PlaceOfBetrothal; `details_of_permission` → PermissionDetails.
- marriage: `bridegroom_*` → Groom*, `vicar_name` → Vicar, `male/female_family_id` → Groom/BrideFamilyId.
- death: `death_place` → FuneralPlace, `death_cause` → CauseOfDeath, `name_of_husband_or_wife` → SpouseName, `from_other_parish` bool.
- tomb: `registration_no` → OrderNo ("Order No."), `type` → TombNo.
- baptism: `pet_name` labelled "Civil name" (property name unchanged).

## Registration numbers
Free text (`RegisterNumbers`):
- New entry with an empty number and a sacrament date → `<max seq used for that register & year + 1>/<yyyy>`
  (only numbers shaped `n/yyyy` count).
- On create, or when the number is changed, a number already used in the same register is rejected, except `Copy`.
  Unchanged imported duplicates stay editable.
- Import warns about "Duplicate registration No." per register + year (year from the number, else the sacrament date).

## Validation
No required fields except: a new one-person entry needs a baptism or civil name; a new betrothal/marriage needs a
name for at least one party; tombs/transfers need a family name. Sacrament dates are NotFuture and must not be
before the date of birth (and communion/confirmation not before baptism, funeral not before death, marriage not before betrothal).
No side effects: saving a register entry never changes parishioners or families (same as the legacy system).

## Import
LegacyId = legacy id. `reg_id`/`male_reg_id`/`female_reg_id` → `_people`; `family_id` → `_families`. When the legacy family
no longer exists but the linked person has a family, that family is used (a note, not a warning). Warnings:
"Parishioner not found", "Family not found" (only for legacy ids > 0), "Duplicate registration No.", "Invalid date", "Duplicate id".
Betrothal family ids (no legacy column) come from the linked parishioners. Maps for the certificate importer:
`_communions, _confirmations, _initiations, _betrothals, _marriages, _deaths, _tombs, _transfers`.

## Endpoints
- `GET /api/prefill/{module}?parishionerId=&familyId=` → field-key → value for a new entry, plus `<key>Title` for links.
  Person registers: house name (family), baptism/civil name, sex, parents, birth and sacrament dates, parish/diocese/vicar
  from ParishSettings. Betrothal/marriage: fills the groom side for men, the bride side for women.
  Transfers: family name, head, ward ("no. name"), from parish/diocese, and members with status ToTransfer/TransferredOut.
  Tombs: family. 404 for unknown modules/records.
- `GET /api/parishioners/{id}/registers` and `GET /api/families/{id}/registers` →
  `[{ module, moduleTitle, id, title, date, role }]` (role "Groom"/"Bride", or "Groom's family"/"Bride's family").
