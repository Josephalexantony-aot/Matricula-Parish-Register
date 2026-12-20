# Design decisions

Decisions on questions the old system left open (decided 20 Dec 2026). Each one says what the system does and why,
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
