# CDMS — Parish Installation Guide

**For:** the person who installs CDMS in a parish (and the parish secretary who helps).
**Covers:** a new installation, bringing over the earlier CDMS Parish Info records, upgrading an existing CDMS, and what to leave with the parish.
**Version:** written for CDMS **1.4.2** and later. The file you install is `CDMS-Setup-x.y.z-x64.exe`.

> CDMS is installed **separately in each parish**. The records stay on the parish's own PC; nothing is sent to a central
> server and no internet connection is needed (except to send a file by WhatsApp from the PC).

**Time needed:** about 1 hour for a first install with the old records; 10 minutes for an upgrade.
**People:** the installer, the parish secretary (to check the records) and, at the end, the vicar (to set the administrator password and see a certificate).

---

## Contents

1. [Before the visit](#1-before-the-visit)
2. [At the parish: first installation](#2-at-the-parish-first-installation)
3. [A parish with no old records](#3-a-parish-with-no-old-records)
4. [Upgrading a parish that already has CDMS](#4-upgrading-a-parish-that-already-has-matricula)
5. [Checklist to print and sign](#5-checklist-to-print-and-sign)
6. [What to leave with the parish](#6-what-to-leave-with-the-parish)
7. [When something goes wrong](#7-when-something-goes-wrong)
8. [Quick reference](#8-quick-reference)

---

## 1. Before the visit

### Bring

| Item | Why |
|---|---|
| `CDMS-Setup-x.y.z-x64.exe` on a **USB drive** | The only file you need to install. It contains everything; the parish PC needs nothing else installed. |
| The 32-bit file `…-x86.exe` as well (only if you built it) | For the rare parish PC running 32-bit Windows. |
| A **second, empty USB drive** | For the backup of the old data now, and the first CDMS backup later. |
| This guide, printed (the checklist in section 5) | To tick off and sign. |

### Check on the phone or by asking the parish

- **Windows version:** Windows 10 or 11 is required. **Windows 7 and 8 are not supported**, even though the old system ran on them. If the PC is older, plan a PC replacement or Windows upgrade first.
- **Free disk space:** at least 500 MB.
- **Who has the Windows administrator password?** Installing needs it.
- **Does the parish PC have the earlier CDMS Parish Info program?** (A folder `C:\apache2` and a folder `C:\database`.) If yes, the records are brought across during the install.
- **Do other computers in the office need to use it?** (For example the secretary uses another PC.) If yes, you will tick one extra option.
- **Do they want to send certificates to phones?** If yes, the same option is needed, plus the Wi-Fi setting in step 2.12.

### Collect these details (they are printed on every certificate)

- Parish name, church name, place, diocese and forane
- Rite (Syro-Malabar or Latin)
- Vicar's name and the assistant vicar's name (if any)
- Parish phone number
- Whether certificates are printed on **pre-printed letterhead paper** (then the top of the page is left blank) or on plain paper
- Names of the people who will use it, and what each needs:
  - **Vicar** (full access, including settings, users and backups)
  - **Parish Secretary** (everyday work; cannot delete or change settings)
  - **Trustee (view only)** (look-up and reprint only)

---

## 2. At the parish: first installation

Plan this for the **end of a working day**, with the parish secretary present.

### 2.1 Check the PC

1. Press **Windows key + Pause** (or open *Settings → System → About*). Confirm **Windows 10 or 11** and **64-bit operating system** (if it says 32-bit, use the `x86` installer instead).
2. Make sure you are signed in as an **administrator**, or have the administrator password ready.

### 2.2 Back up the old data first

1. Open `C:\database` (or whichever drive holds the `database` folder).
2. Copy **`parish.sl3`** to the USB drive. This file *is* the old system's records.

The installer only **reads** this file and never changes it. The backup is a safety net.

### 2.3 Run the installer

1. Plug in the USB drive and double-click **`CDMS-Setup-x.y.z-x64.exe`**. If Windows asks "Do you want to allow this app to make changes?", click **Yes**.
2. If **Windows protected your PC** (SmartScreen) appears, because the file is not code-signed: click **More info → Run anyway**.
3. **Records from the old system** page (shown only on a first install):
   - The installer looks for `parish.sl3` on every drive and fills it in. Check that it is the right file.
   - Keep it to **import the old records**. Clear the box for a parish starting fresh (see section 3).
4. **Select Additional Tasks:**

   | Option | Tick it when |
   |---|---|
   | **Let other computers in the parish office use it** | Another PC in the office will use CDMS, **or** the parish wants to send certificates to phones. This opens port 8585 in the Windows firewall for private/office networks. |
   | **Create a desktop shortcut** | Always, so staff can find it. |

5. Click **Install**. It takes 2 to 3 minutes:
   - "Importing the records from the old system…" (about 1 minute)
   - "Starting CDMS (attempt 1 of 3)…" — the installer waits for the service to start and retries if the first start is slow.
6. Read the notes on the last page, leave **Open CDMS now** ticked, and click **Finish**. The browser opens **http://localhost:8585**.

> If you see "The CDMS service did not start after three tries": restart the PC, or open PowerShell as administrator and run
> `Start-Service CDMS`. The records are safe; nothing was deleted. See [section 7](#7-when-something-goes-wrong).

### 2.4 The first screen

CDMS opens **straight on the dashboard**. There is no sign-in and there are no user accounts: everyone at the parish PC (and on
office PCs that connect to it) can look up, add and edit records and issue certificates.

Only two pages belong to the **system administrator** and ask for the **administrator password**: *Administrator → Backups* and
*Administrator → Data clean-up*. The password is set the first time one of them is opened (step 2.7).

### 2.5 Fill in the parish details

Open **Parish Settings** and enter everything collected in section 1: parish name, church, place, diocese, forane, rite, vicar, assistant vicar, phone.

- **Certificate printing → blank space at the top:** raise it if certificates are printed on pre-printed letterhead paper.
- Until the parish name is filled in, certificates cannot be issued (a message says so).

### 2.6 Check the imported records, with the secretary

1. Open **Reports**. Compare the numbers with the old system's Reports page.

   | Line | What to expect |
   |---|---|
   | Families, Members, Religious Members | The same as the old system (members include any identical copies until the clean-up) |
   | Baptisms, Confirmations, Marriages | The same, or one to three higher (the old report skipped some entries). **Before the clean-up they include any identical copies**; afterwards they drop to the real numbers. |
   | **Holy Communions** | Often **much higher** than the old report. The old report left out entries with a blank or garbled date; the new one counts them all and shows "N without a date". |
   | **Transferred Members** | Often higher. The old line counted only members still marked "transfer", not those already moved. |

2. Open **System → Import report**. It lists records the old system let through without checking. **Nothing was dropped.** The commonest are entries linked to a family that was deleted in the old system. They are kept without a family. Show the secretary, and leave the list; she can fix them over time.
3. Open **Administrator → Data clean-up** *before* judging the numbers. The old system could save one entry again and again, so some parishes' records contain **hundreds of identical copies** of the same entry (one parish had about 2,800), which inflate the counts and make up most of the import report. The screen lists them and shows which copy is kept. Show the list to the vicar (use **Download list** for a printout), and run **Clean up…** once he agrees (it needs the administrator password). A full backup is taken first, one copy of each group always stays, and nothing a certificate was issued from is removed. Groups of 10 or more identical copies are suggested; smaller groups are never ticked, and are checked against the register book. After a clean-up the **Needs Attention** number on the dashboard falls by itself (it counts only findings whose record still exists and has not been edited since the import).
4. Open **System → Data review**. It lists members who appear **twice** in the same register (often an entry plus a "Copy"). Do not merge them by guessing: the right entry has to be checked against the physical register book.

### 2.7 Set the administrator password

Open **Administrator → Backups**. On a new installation it asks to **set** the administrator password (at least **8 characters**).

- The vicar (or whoever looks after the system) chooses it. Write it down and keep it somewhere safe outside the office: the system
  stores only a one-way scramble and **cannot show it**.
- Once entered, the administrator pages stay open on that computer for 30 idle minutes, until the browser is closed, or until
  **Lock now** is clicked. **Change password** is on the same bar.
- Upgraded installations: the **Vicar's old sign-in password** opens the administrator pages; nothing needs setting.
- A forgotten password can be cleared on the parish PC only (section 7).

### 2.8 Print a test certificate

1. Open **Issue Certificate** on the dashboard, choose *Baptism Certificate*, search a name, and issue it.
2. Print it on the paper the parish will use. If the text starts too high or too low on letterhead paper, change **Parish Settings → Certificate printing → blank space at the top** and print again.
3. Check the vicar's name, the parish name and the seal line.

### 2.9 Make the first backup

1. Open **System → Backups** and click **Back up now**, then **Download**.
2. Save it to the **second USB drive**. Give the drive to the vicar or secretary to keep **outside the office**.

The system also backs up automatically every day (the last 30 are kept) on the same PC. A copy on a USB drive is what protects the records from a dead disk or theft.

### 2.10 Other computers in the office (only if you ticked the network option)

On each other PC, open Edge or Chrome and go to `http://<name or IP of the parish PC>:8585`. Find the IP by typing `ipconfig` in a Command Prompt on the parish PC (look for *IPv4 Address*). Ask the parish to give that PC a **fixed IP** in the router, so the address never changes. Add a bookmark.

### 2.11 Stop the old system

Once the secretary has checked the import, **stop the earlier CDMS Parish Info program**, so no new entries go into it. Open PowerShell as administrator:

```powershell
Stop-Service Apache2.4
Set-Service Apache2.4 -StartupType Disabled
```

Leave `C:\database\parish.sl3` where it is, as an archive. (This also removes a security weakness of the old system: it lets anyone on the network run commands on its database.)

### 2.12 Sending a certificate to a phone (optional)

*Send to phone* shows a QR code on the certificate page. A phone on the **same Wi-Fi** scans it and downloads the PDF straight from the parish PC, without internet or WhatsApp. It needs:

1. The **network option** ticked in the installer (step 2.3).
2. The phone on the **same Wi-Fi** as the PC (not mobile data).
3. The PC's Wi-Fi set to **Private** in Windows. Windows often calls a new Wi-Fi *Public*, which blocks phones. Fix it once, either way:

   - **Settings:** *Settings → Network & internet → Wi-Fi → click the network name → Network profile type → Private network.*
   - **PowerShell (as administrator):**
     ```powershell
     Get-NetConnectionProfile
     Set-NetConnectionProfile -InterfaceAlias 'Wi-Fi' -NetworkCategory Private
     ```

   Only do this for the parish's **own trusted Wi-Fi**, never a public one.

4. Test it: open a certificate, click **Send to phone**, and scan the code with the phone's camera.

### 2.13 Show the staff (15 minutes)

Show the secretary and the vicar, in this order:

1. Find a family → open a member.
2. **Issue Certificate** → pick a certificate → search → issue → print.
3. **Registers** (the nine register books) and adding an entry.
4. **Reports** and **Calendar** (birthdays, anniversaries, feast days).
5. **System → Backups**, and how often to take a USB copy (weekly).
6. Where to find help: this guide and the **Quick reference** below.

---

## 3. A parish with no old records

A new parish (or one that wants to start empty) follows section 2, except:

- At step 2.3, **clear the "Old database" box** on the *Records from the old system* page.
- Skip steps 2.2, 2.6 (import part) and 2.11.
- Start by adding the **wards** (*Wards*), then **families and members**.

---

## 4. Upgrading a parish that already has CDMS

Run the newer setup file **over** the old version. **Do not uninstall first.** All records and settings stay in `C:\ProgramData\CDMS`.

1. **Back up first:** *System → Backups → Back up now → Download* to a USB drive.
2. Run **`CDMS-Setup-x.y.z-x64.exe`** as administrator. The installer stops the service, replaces the program, starts it again and updates the database by itself. You are not asked about the old database again.
3. On the options page, **keep "Let other computers in the parish office use it" ticked** if it was ticked before. Windows normally pre-ticks what was chosen last time, but check: if it is cleared, the installer closes the service to other devices again and removes its firewall rule.
4. Wait for "Starting CDMS…". It retries up to three times; if it still fails, run `Start-Service CDMS` (see section 7).
5. Open **http://localhost:8585** and press **Ctrl+F5** once so the browser loads the new screens.
6. Check **Settings → Apps → CDMS** shows the new version, and open the dashboard and one certificate.

**Upgrading from "ParishNext"** (versions before 1.1.0, before the program was renamed): run the CDMS setup as usual. It **copies** the records, accounts, settings and backups to `C:\ProgramData\CDMS`, switches the service to the new name and then removes the old program. The old data folder `C:\ProgramData\ParishNext` is never touched, so it stays as a backup. Delete it by hand after a week of normal use. Everyone signs in again once.

---

## 5. Checklist to print and sign

**Parish:** ______________________________  **Date:** ______________  **Version installed:** ____________

| # | Step | Done |
|---|---|---|
| 1 | PC is Windows 10/11, administrator access available | ☐ |
| 2 | Old `parish.sl3` copied to USB (if the parish has the old system) | ☐ |
| 3 | Installer run; service started; http://localhost:8585 opens | ☐ |
| 4 | Network option ticked (if other PCs or phones will be used) | ☐ |
| 5 | Administrator password set (*Administrator → Backups*), written down and kept safe | ☐ |
| 6 | Parish settings filled in (name, place, diocese, rite, vicar, phone) | ☐ |
| 7 | Report counts compared with the old system; import report shown to the secretary | ☐ |
| 8 | Top-bar **Download Backup** tried; the file saved to USB | ☐ |
| 9 | Test certificate printed on the parish's paper; alignment OK | ☐ |
| 10 | First backup downloaded to USB and given to the vicar/secretary | ☐ |
| 11 | Other office PCs connect (if used); phone download tested (if used) | ☐ |
| 12 | Old system stopped and disabled (if the parish had it) | ☐ |
| 13 | Staff shown the basics (section 2.13) | ☐ |

**Installed by:** ______________________   **Received by (parish):** ______________________

---

## 6. What to leave with the parish

- **Weekly backup:** every week, click **Download Backup** in the top bar and save the file to a USB drive kept **outside the office**. The PC holds the only copy of the parish's records.
- **The administrator password** is written down and kept safe. Without it, Backups and Data clean-up cannot be opened (it can be cleared on the parish PC: section 7).
- **A change of vicar:** change the administrator password (*Administrator → Backups → Change password*). The vicar's name for certificates is in *Parish Settings*; update it on the day he arrives. Old certificates keep the name they were issued with.
- **Do not turn the PC off during a backup or an install**, and do not delete `C:\ProgramData\CDMS`: that folder holds every record.
- **Windows updates and restarts are fine.** The program starts again by itself.

---

## 7. When something goes wrong

| Problem | What to do |
|---|---|
| **The installer says "Windows protected your PC"** | *More info → Run anyway*. The installer is not code-signed. |
| **The installer stops with an error about writing the setup file or an icon** (only when *building* the installer) | Antivirus is scanning the output folder. Run the build again, or exclude the `deploy\output` folder from the antivirus. |
| **"The CDMS service did not start after three tries"** | Restart the PC. Then, if needed, open PowerShell as administrator and run `Start-Service CDMS`. If it still fails, check that nothing else uses port 8585: `Get-NetTCPConnection -LocalPort 8585`. The records are safe. |
| **The browser says the site can't be reached** | Open *Services* (Windows key, type "services"), find **CDMS Parish Info** and click **Start**. |
| **Other PCs cannot connect** | The network option was not ticked (run the installer again and tick it); or the parish PC's address changed (give it a fixed IP); or the Wi-Fi is *Public* (set it to *Private*, section 2.12). |
| **Send to phone shows the QR code but the phone keeps loading** | The PC's Wi-Fi is *Public* in Windows: set it to *Private* (section 2.12). Check the phone is on the same Wi-Fi, not mobile data, and the router does not isolate devices ("client isolation"). |
| **Certificates show a blank heading** | *Parish Settings* has not been filled in. |
| **Printed certificates start too high or too low on letterhead paper** | *Parish Settings → Certificate printing → blank space at the top*. |
| **The administrator password is forgotten** | On the parish PC, open PowerShell **as administrator** and run `& "C:\Program Files\CDMS\CDMS.exe" reset-admin-password`. It clears the password (no records are touched); the next visit to *Administrator → Backups* asks for a new one. |
| **The PC died or was replaced** | Install CDMS on the new PC (section 2.3, **clear** the old-database box), set the administrator password, and restore the latest USB backup: *Administrator → Backups → Restore from file…*. |
| **A new version looks wrong** | Do not delete anything. *Administrator → Backups* can restore the backup taken before the upgrade. Note the version and what you saw, and report it. |

---

## 8. Quick reference

| What | Where |
|---|---|
| Open the program | http://localhost:8585 (Start menu → CDMS, or the desktop shortcut) |
| From another PC | `http://<IP of the parish PC>:8585` |
| Program files | `C:\Program Files\CDMS\` |
| **All records** | `C:\ProgramData\CDMS\cdms.db` |
| Automatic backups (last 30) | `C:\ProgramData\CDMS\backups\` |
| Import log and report | `C:\ProgramData\CDMS\import-*.log`, and *System → Import report* |
| Windows service | **CDMS Parish Info**, starts with Windows and restarts itself if it stops |
| Start / stop the service | `Start-Service CDMS` / `Stop-Service CDMS` (PowerShell as administrator) |
| Old system (kept untouched) | `C:\apache2\` and `C:\database\parish.sl3` |
| Uninstall | *Settings → Apps → CDMS → Uninstall* (the data folder is kept) |
| Internal names | Since 1.7.0 everything is called **CDMS**: the program file (`CDMS.exe`), the Windows service (`CDMS`) and the folders. Upgrading from an earlier version copies the records to `C:\ProgramData\CDMS` and keeps the old data folder as a backup. |
| Port | 8585 (the old system used 8080, so both can run side by side) |

**Administrator password:** at least 8 characters; five wrong tries from one computer lock it out for 5 minutes.
**Security:** the office network connection is plain HTTP, so use it only on the parish's own network. Never expose port 8585 to the internet.

More detail (building the installer, technology, design decisions): [INSTALL.md](INSTALL.md), [tech.md](tech.md), [decisions.md](decisions.md). What changed in each version: [../CHANGELOG.md](../CHANGELOG.md).
