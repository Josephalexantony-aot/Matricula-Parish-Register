# Family tree (one household)

*Families → open a family → **Family tree*** (`/families/:id/tree`). Shows the head, spouse, children, grandchildren and
the children's spouses of **one** family, with a **Fit to width / Full size** switch and **Print tree** (A4 landscape,
shrunk to fit one page).

## Why it is inferred
The records have no father / mother / spouse links — only typed names (`FatherName`, `MotherName`, `SpouseName`) and a
free-text "relation to head" (`FamilyPosition`). The tree is therefore **worked out** in the browser from those fields.
Nothing is stored and nothing is guessed silently: what cannot be placed is listed under *Not placed in the tree*.

## Files
| File | Role |
|---|---|
| `web/src/familyTree.ts` | The logic. Pure functions (no React) so it can be tested on every family. |
| `web/src/pages/FamilyTree.tsx` | The screen: tree, fit/full toggle, print, "not placed" list. |
| `web/src/index.css` (`.ftree`, `.fp`) | Connecting lines, person cards, print colours. |
| `api/Endpoints/ParishEndpoints.cs` | `GET /api/families/{id}/tree-data` — the family and its members with typed names. |

## Rules, in order of trust
1. **Typed parent names** — `FatherName` / `MotherName` must match a member of the right gender who is at least 13 years
   older and one generation up (generation comes from the position text). Two equally good matches → no link.
   Married-in people (wife, husband, son-/daughter-in-law) are skipped: their typed parents belong to another family.
2. **Positions that name a member** — "Son of X", "Wife of X" link to X.
3. **Plain positions** — "Son"/"Daughter" → the head and his wife; "Mother"/"Father" → the head's parents;
   "Brother"/"Sister" → siblings of the head (sharing the head's parents when those are present).
4. **Couples** come from: head + "Wife"/"Husband"; two people typed as the parents of the same child; "Wife of X";
   a typed spouse name; and, last, a daughter-/son-in-law with exactly one possible unmarried adult child (drawn with a dashed line).
   A couple must be two adults of the other gender born ≤ 30 years apart.
5. Several heads marked → the extra ones become separate branches ("Other branches in this household").
   No head marked → the oldest suitable member is shown as head, with a warning.

## Quality on the imported data (483 families, 2,291 members)
- No errors; nobody lost or shown twice in any family.
- 91% of members in the main tree, 8% in other branches, under 1% not placed.
- 410 families show children, 160 show grandchildren; 571 couples; no same-gender, under-16 or >30-year couples.
- 10 parent links contradict the birth dates (child not 13+ years younger than the parent): data-entry errors, shown as recorded.

## Improving a tree
Correct the member's relation, father's/mother's name or spouse name — the tree updates the next time it is opened.
Linking people across *different* families (e.g. a bride to her parents' family) is not done: the old data rarely has it
(8 of 1,808 marriages record both birth families).
