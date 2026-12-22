# Data clean-up (copies of the same entry)

*System → Data clean-up* (`/cleanup`, administrators). Why it exists: `docs/decisions.md` §12.

## Files
| File | Role |
|---|---|
| `api/Modules/CloneGroup.cs` | the result type: a group of copies, the copy to keep, the copies to remove, the copies that must stay |
| `api/Modules/ModuleEngine.cs` | `FindCloneGroupsAsync` (the scan), `DeleteManyAsync`, `CountReferencesAsync`, on every module |
| `api/Modules/DeleteGuard.cs` | the "may this be deleted?" rule: `WhyNotAsync` (one record, used by the Delete button) and `WhyNotManyAsync` (many at once, used here) |
| `api/Endpoints/CleanupEndpoints.cs` | `GET /api/cleanup/scan`, `POST /api/cleanup/apply` |
| `api/Services/BackupService.cs` | the `before-cleanup` backup kind |
| `web/src/pages/Cleanup.tsx` | the screen |

## What counts as a copy
Per module (the nine registers and members), every field of the module is compared except the display order (`sortOrder`).
* **`exact`:** identical in every field, including the registration number.
* **`sameExceptNumber`:** identical except `registrationNo` (the old system numbered some repeats 70, 71, 72…); only rows that are not already in an exact group are considered.
* A row needs at least three filled-in fields, so blank placeholder rows are never grouped.
* In the **registers**, reference fields (links to a member or family) are **not** compared: each copy often links to its own copy of the member, so comparing the links hid about a third of the copies. Members **do** compare their family link.

## Which copy stays
In this order: a copy a certificate was issued from, a copy with attachments, a copy that does **not** point at a member copy that is about to be removed (members are scanned first), a copy linked to a real member, then the lowest legacy id, then the oldest. The others are `Remove`; those that have a certificate or attachment are `Blocked` and always stay.

## Apply
1. Needs `Confirm = "CLEAN"` and at least one group key (400 otherwise).
2. The scan is repeated; only groups whose key (module, tier, hash of the fields) still exists are applied (409 when none match, so a changed database is never cleaned from an old scan).
3. A `before-cleanup` backup is taken (`VACUUM INTO`).
4. Registers first, members last (member copies can only go once the register copies that pointed at them have gone). For each group, `DeleteGuard.WhyNotManyAsync` finds the copies that must stay (certificates, anything that still references them); the rest are deleted in one statement per 400 rows, with their attachments.
5. One Activity log entry per group ("Removed N identical copies of …"); the per-row audit is switched off for the deletion, and the backup is the way back.

## Numbers (copy of the real Purappuzha data)
Scan 2 s; 117 groups, 2,905 removable copies (2,765 in the 5 suggested groups). Applying the suggested groups: 3 s (it was 160 s when each copy was checked and saved on its own).
Tested: wrong or missing confirmation and an unknown group are refused; with certificates issued from two copies, the keeper moved to a copy with a certificate, the other certificate copy was kept, and both certificates still print; the normal Delete button still refuses a ward that is in use; the screen was driven in a real browser (scan, tick, type CLEAN, result, rescan).

## Limits
Only exact (or number-only) copies are found. Families and wards are not scanned (the old data had no copies there). Near-copies (a different godparent, a typo) are for *Data review* and a person.

## The "Needs Attention" count (`api/Import/ImportFindings.cs`)
The import report is a snapshot written once. `ImportFindings.StillOpenAsync` works out which of its findings still need attention *now*: a finding is **reviewed** when its record no longer exists (for example after the clean-up), or its `UpdatedAt` is later than the import finished plus 5 minutes (it was edited); certificates cannot be edited, so they count as open while they exist; "Parish details missing" is open until the parish name is filled in; findings for tables it does not know stay open. The legacy table name in each finding is matched to its entity by `LegacyId`.
`GET /api/stats` returns `toReview` (open) and `reviewedIssues`; `GET /api/import/latest` returns the report with `Open` on each finding and `OpenIssues` in total. Nothing in the report is changed or stored.
Measured on a copy of the real data: 4,510 open before the clean-up, 666 after (3,845 reviewed); editing one flagged member took it from 666 to 665.
