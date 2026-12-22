# CDMS — web app

The React + TypeScript + Vite front end of CDMS Parish Info. The project overview is in the [main README](../README.md); this file is only about this folder.

```powershell
npm install
npm run build     # type-check (tsc -b) and build into ../api/wwwroot, which the backend serves
npm run dev       # live-reloading server on http://localhost:5173 (proxies /api to the backend on 5185); start the backend with ..\dev.ps1
```

* `src/pages/` — one file per screen (Dashboard, Families, FamilyTree, Registers, Reports, IssueCertificate, Certificates, …); generic list and record screens for the ~58 modules are `ModuleList.tsx` and `ModuleRecord.tsx`, driven by `/api/meta`.
* `src/certificates/` — the printed layouts (one per certificate type), `layout.tsx` (A4 sheet) and `pdf.ts` (PDF creation).
* `src/components/` — shared pieces (charts, delete dialog, attachments, Send to phone, …).
* `src/appearance.tsx`, `src/liturgy.ts`, `src/theme.ts` — colour themes, church-season look, the glass theme (see `../docs/build/appearance.md`).

Checks: `npx tsc -p tsconfig.app.json --noEmit` and `npm run lint`.
