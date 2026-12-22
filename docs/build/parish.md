# Parish core: families, parishioners and parish/institution modules

Spec: `docs/legacy/01-parish-core.md`.

## Files
- `api/Data/Entities.cs` – `Ward`, `Family`, `Parishioner`, `PersonStatus`, `FamilyStatus`.
- `api/Data/Entities.Parish.cs` – ReligiousMember, WardUnit, Forane, ParishionerRelation, PiousOrganization, PiousOrgMember, Institution, InstitutionMember, ConventMember, SundaySchoolStaff, SundaySchoolStudent, FamilyGroup, GroupMember.
- `api/Modules/Catalog.cs` (`AddParish`, shared option lists), `Catalog.ParishExtra.cs` (Parish menu), `Catalog.Institutions.cs` (Institutions menu).
- `api/Import/LegacyImporter.cs` (wards, families, parishioners, status mapping), `LegacyImporter.Parish.cs` (other tables, helpers prefixed `P…`, family-head check).
- `api/Endpoints/ParishEndpoints.cs` – `/api/families` (list: `q`, `wardId`, `status` = value or `all`, default current; `isDalitFamily`), `/api/families/{id}` (header + members), `/api/parishioners/{id}` (person, certificates, religious-member entries).
- `web/src/pages/Families.tsx`, `FamilyDetail.tsx`, `ParishionerDetail.tsx`. Field sections come from `/api/m/{families|parishioners}/{id}` and the module's FieldDefs. Register links come from `/api/{families|parishioners}/{id}/registers` (written by the registers area). If that endpoint is missing, the page lists only baptism records.

## Legacy column → property (non-obvious ones)
| Legacy | New | Note |
|---|---|---|
| family.athmasthithi_book / _page | RegisterBookNo / RegisterPageNo | |
| head_person_father / _mother / _wife_details | HeadFatherName / HeadMotherName / HeadSpouseDetails | |
| date_of_separation, residing_from | DateOfSeparation, ResidingFrom | Free text, as in the legacy data |
| dalit_family | IsDalitFamily | |
| monthly_income | MonthlyIncome (decimal) | 0 → empty |
| parishioner.holy_eucharist_details | HolyCommunionDate | dd/mm/yyyy text in legacy; 01/01/1000 → empty |
| annual_confession | OrdinationDate | Shown as "Date of ordination/profession" in the old SPA |
| religious_details | PiousAssociations | "Pious Association Membership" |
| married / represent_family / special_attention | IsMarried / RepresentsFamily / NeedsAttention ("UOR") | |
| married_and_reside | MarriedAndResiding | The old SPA labelled it "Divorced" and the old CGI labelled it "Married and reside". The data is almost all married heads and wives, so it is kept as "Married & residing here". **Confirm with the parish.** |
| place | Place ("Place of work / study") | |

## Statuses
- Person: `Active`, `TempTransferred` (legacy `temp_transfer`), `ToTransfer` (legacy `transfer` when the family is still current), `TransferredOut` (`transfered`, or `transfer` inside a transferred family), `MarriedOut` (`Married`), `Deceased`.
- Family: `Active`, `TempTransferred` (`temp_transfer` / `temp_transfered`), `TransferredOut` (`transfer` / `transfered`).

## Rules
- Families can be deleted by an administrator, but **only while nothing depends on them** (no members, no issued certificates); the reason is shown otherwise (see `docs/decisions.md` §6). For a death or transfer, change the *status* instead. To move a member, edit the member's Family field.
- When you save a parishioner with **Head of family** ticked, the mark is cleared on the other members, and the family's "Official name of head" is set to this member's name.
- Athmasthithi No. must be unique only when it is entered or changed. The legacy data has duplicates, and those records can still be saved.
- A family-head disagreement in the import is reported as a warning, never fixed: no head, several heads, or a head name that differs from the head member.
- Blood groups are normalised (`B+ve` → `B+`). The `#39;`-style escapes are decoded in the parish tables.

## Not imported
- `removed_family` and `removed_parishioner`: both are empty, and their columns are a subset of family/parishioner. Their job is done by the status field. If rows exist, the import warns.
- `parishioner_events` and `family_register`: empty. The import warns if they have rows.
- `data_form`: the raw wizard submissions, whose data is already in parishioner and the registers. The import adds a note.
