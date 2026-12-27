import { ErrorBoundary } from './ErrorBoundary'
import { Fragment, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider, IconButton, MenuItem, Stack, TextField, Tooltip, Typography,
} from '@mui/material'
import CloseIcon from '@mui/icons-material/CloseOutlined'
import { MousePointerClick, ZoomIn, ZoomOut } from 'lucide-react'
import { ApiError, api, qs } from '../api'
import { templates, type CertificateBundle } from '../certificates'
import { dt, sexLabel } from '../certificates/layout'
import { FieldInput } from './fields'
import { DateInput } from './DateInput'
import { fmtDate, todayIso } from '../format'
import { useLocation, useNavigate } from 'react-router-dom'
import { Loading } from './common'
import { useModule, type CertificateTypeRef, type FieldDef, type RecordData } from '../meta'
import { sections } from '../pages/ModuleRecord'
import { sheetBackdrop } from './RegisterEditor'

/**
 * Issuing a certificate from the member page: the real A4 layout on the left, drawn live from the record it is printed
 * from (a register entry, or the member), and on the right only the details that this certificate prints.
 *
 * Which details: the layout reads the record through a recorder, so the right side lists exactly the fields that the
 * certificate uses — no hand-kept list per certificate. Clicking a line on the certificate finds the field behind it
 * (by its value, or by the row's label) and highlights it on the right. Corrections update the certificate as you type;
 * "Save & issue" saves them into the record, then the issue dialog (date, signed by …) issues it and opens the print screen.
 */
export function CertificatePreview({ type, module, recordId, party: initialParty, onClose, onIssued, initialIssue }: {
  type: CertificateTypeRef; module: string; recordId: string; party?: string | null
  onClose: () => void; onIssued?: () => void
  /** Carried over from the register editor's "Save & issue": date of issue and who signs. */
  initialIssue?: { issueDate: string; issuedBy: 'Vicar' | 'Asst. Vicar'; signedBy: string | null }
}) {
  const qc = useQueryClient()
  const nav = useNavigate()
  const here = useLocation()
  const { module: def } = useModule(module)
  // groom or bride, for the two-sided betrothal / marriage certificates
  const [party, setParty] = useState<string | null>(initialParty ?? type.parties?.[0] ?? null)
  const [issueDate, setIssueDate] = useState(initialIssue?.issueDate ?? todayIso())
  const [zoom, setZoom] = useState(0.8)
  const bundle = useQuery({
    queryKey: ['certificate-preview', type.key, recordId, party ?? null],
    queryFn: () => api.get<CertificateBundle>(`/certificates/preview${qs({ type: type.key, recordId, party: party ?? undefined })}`),
    gcTime: 0,
  })
  // Already issued (same type, record and person)? Then issuing updates that certificate instead of adding a new one.
  const existing = useQuery({
    queryKey: ['certificate-existing', type.key, recordId, party ?? null],
    queryFn: () => api.get<{ certificate: { id: string; serialNo: number; legacyId: number | null; issueDate: string | null; revision: number } | null }>(
      `/certificates/existing${qs({ type: type.key, recordId, party: type.parties ? party ?? undefined : undefined })}`),
  })
  const prior = existing.data?.certificate ?? null
  const [draft, setDraft] = useState<RecordData | null>(null)
  useEffect(() => { if (bundle.data?.source && !draft) setDraft(bundle.data.source as RecordData) }, [bundle.data, draft])
  // who signs: Vicar / Asst. Vicar and the name printed above it (defaults from Parish settings; editable here)
  const [issuedBy, setIssuedBy] = useState<'Vicar' | 'Asst. Vicar'>(initialIssue?.issuedBy ?? 'Vicar')
  const [signer, setSigner] = useState<string | null>(initialIssue?.signedBy ?? null)
  const parishSigner = bundle.data ? (issuedBy === 'Vicar' ? bundle.data.parish.vicarName : bundle.data.parish.assistantVicarName) ?? '' : ''
  const signedBy = signer ?? parishSigner
  const [flash, setFlash] = useState<string[]>([])
  const fieldBox = useRef<HTMLDivElement>(null)

  // ---- which fields the certificate prints: recorded while the layout reads the record
  const read = useRef(new Set<string>())
  const [usedKeys, setUsedKeys] = useState<string[]>([])
  const tracked = useMemo(() => draft && new Proxy(draft, {
    get(t, k, r) { if (typeof k === 'string') read.current.add(k); return Reflect.get(t, k, r) },
  }), [draft])
  useEffect(() => { if (read.current.size !== usedKeys.length) setUsedKeys([...read.current]) })

  const editable = (def?.fields ?? []).filter((f) => !f.readOnly && !f.hidden)
  const shown = editable.filter((f) => usedKeys.includes(f.key))
  const original = bundle.data?.source as RecordData | undefined
  const changed = !!draft && !!original && editable.some((f) => (draft[f.key] ?? null) !== (original[f.key] ?? null))

  // Save the corrections (if any), issue the certificate and go straight to its print page.
  const save = useMutation({
    mutationFn: async () => {
      if (changed) await api.put(`/m/${module}/${recordId}`, Object.fromEntries(editable.map((f) => [f.key, draft![f.key] ?? null])))
      return api.post<{ id: string; serialNo: number }>('/certificates/issue', {
        type: type.key, recordId, party: type.parties ? party : null, issueDate, signedBy, issuedBy, receivedBy: null, remarks: null,
      })
    },
    onSuccess: (c) => {
      for (const k of ['m', 'parishioner', 'family', 'families', 'certificates', 'stats']) qc.invalidateQueries({ queryKey: [k] })
      onIssued?.()
      nav(`/certificates/${c.id}/print?back=${encodeURIComponent(here.pathname + here.search)}`)
    },
  })
  const errors = save.error instanceof ApiError ? save.error.fieldErrors : {}

  // ---- clicking the certificate: find the field behind the clicked line and highlight it on the right
  function onSheetClick(e: MouseEvent) {
    if (!draft) return
    const el = (e.target as HTMLElement).closest('td, p, div') as HTMLElement | null
    if (!el) return
    const keys = fieldsFor(el, shown, draft)
    if (keys.length === 0) return
    setFlash(keys)
    const first = fieldBox.current?.querySelector<HTMLElement>(`[data-field="${keys[0]}"]`)
    first?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    first?.querySelector<HTMLElement>('input, textarea, [role="combobox"]')?.focus({ preventScroll: true })
    window.setTimeout(() => setFlash((f) => (f === keys ? [] : f)), 2600)
  }

  const Template = templates[type.key]
  const b = bundle.data
  // The layout reads the record being edited (for member certificates the member is that record).
  const live: CertificateBundle | null = b && tracked
    ? { ...b, source: tracked, person: module === 'parishioners' ? tracked : b.person, family: module === 'families' ? tracked : b.family, certificate: { ...b.certificate, signedBy, issuedBy, issueDate, party: (party as 'Groom' | 'Bride' | null) } }
    : null

  return (
    <>
      <Dialog open onClose={() => { if (!save.isPending) onClose() }} fullScreen>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1.5, pb: 1 }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            {prior ? 'Update' : 'Issue'}: {type.name}{party ? ` — ${party}` : ''}
            <Typography variant="body2" color="text.secondary">
              Check the certificate. Click any line on it to find that detail on the right; corrections show on the certificate as you type
              and are saved in the {def?.singular.toLowerCase() ?? 'record'} when you issue.
            </Typography>
          </Box>
          <Tooltip title="Smaller"><IconButton onClick={() => setZoom((z) => Math.max(0.45, +(z - 0.1).toFixed(2)))}><ZoomOut size={18} /></IconButton></Tooltip>
          <Typography variant="caption" sx={{ minWidth: 38, textAlign: 'center' }}>{Math.round(zoom * 100)}%</Typography>
          <Tooltip title="Larger"><IconButton onClick={() => setZoom((z) => Math.min(1.3, +(z + 0.1).toFixed(2)))}><ZoomIn size={18} /></IconButton></Tooltip>
          <IconButton onClick={onClose} aria-label="Close" disabled={save.isPending}><CloseIcon /></IconButton>
        </DialogTitle>
        <DialogContent dividers sx={{ p: 0, display: 'flex', minHeight: 0 }}>
          {bundle.isLoading || (b?.source && !draft) ? <Box sx={{ flex: 1 }}><Loading /></Box>
            : bundle.error || !b ? <Box sx={{ p: 3 }}><Alert severity="error">{bundle.error?.message ?? 'The certificate could not be prepared.'}</Alert></Box>
              : !Template || !live ? <Box sx={{ p: 3 }}><Alert severity="warning">This certificate has no printed layout, or its record could not be found.</Alert></Box>
                : (
                  <>
                    {/* the certificate, as it prints; lines can be clicked */}
                    <Box sx={{ flex: 1, overflow: 'auto', py: 3, ...sheetBackdrop }}>
                      <Box onClick={onSheetClick} sx={{
                        zoom, width: 'fit-content', mx: 'auto', bgcolor: '#fff', colorScheme: 'light', borderRadius: '2px', cursor: 'pointer',
                        boxShadow: '0 1px 2px rgba(0,0,0,0.08), 0 18px 50px -14px rgba(var(--accent-rgb),0.45)',
                        '& tr:hover td, & p:hover': { backgroundColor: 'rgba(28,126,214,0.08)' },
                      }}>
                        <ErrorBoundary what="The certificate" compact><Template b={live} s={live.source!} /></ErrorBoundary>
                      </Box>
                    </Box>
                    {/* only the details this certificate prints */}
                    {def && (
                      <Box ref={fieldBox} sx={{ width: { xs: '100%', md: 420 }, flexShrink: 0, overflow: 'auto', p: 2.5, borderLeft: 1, borderColor: 'divider' }}>
                        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Details on this certificate</Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 1.5 }}>
                          <MousePointerClick size={14} /> From the {def.singular.toLowerCase()}. Click a line on the certificate to find it here.
                        </Typography>
                        {/* missing parish details: a warning only — the certificate can still be issued and printed */}
                        {b && !b.parish.parishName?.trim() && (
                          <Alert severity="warning" sx={{ mb: 1.5 }}>
                            The parish details (name, place, diocese) are not filled in, so the heading prints without them. You can still issue and
                            print; fill them in under Parish Settings for later certificates.
                          </Alert>
                        )}
                        {prior && (
                          <Alert severity="info" sx={{ mb: 1.5 }}>
                            Certificate No. {prior.legacyId ?? prior.serialNo} was already issued{prior.issueDate ? ` on ${fmtDate(prior.issueDate)}` : ''}.
                            Issuing it again <b>updates that certificate</b> (same number, revision {prior.revision + 1}); the change is kept in its update history.
                          </Alert>
                        )}
                        {/* the signature: who signs, and the name printed above "Vicar" */}
                        <Typography variant="overline" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>Issue</Typography>
                        <Stack spacing={1.5} sx={{ mb: 2 }}>
                          {type.parties && (
                            <TextField select label="Certificate for" value={party ?? ''} onChange={(e) => setParty(e.target.value)}>
                              {type.parties.map((p) => <MenuItem key={p} value={p}>{p}</MenuItem>)}
                            </TextField>
                          )}
                          <DateInput label="Date of issue" value={issueDate} onChange={(v) => setIssueDate(v ?? todayIso())} />
                          <TextField select label="Signed by" value={issuedBy} onChange={(e) => { setIssuedBy(e.target.value as 'Vicar' | 'Asst. Vicar'); setSigner(null) }}>
                            <MenuItem value="Vicar">Vicar</MenuItem>
                            <MenuItem value="Asst. Vicar">Asst. Vicar</MenuItem>
                          </TextField>
                          <TextField label={issuedBy === 'Vicar' ? "Vicar's name" : "Asst. Vicar's name"} value={signedBy} onChange={(e) => setSigner(e.target.value)}
                            helperText="Printed above the signature line. Defaults to the name in Parish settings." />
                        </Stack>
                        <Divider sx={{ mb: 1.5 }} />
                        {save.error && <Alert severity="error" sx={{ mb: 1.5 }}>{errors.settings?.[0] ?? errors.party?.[0] ?? (Object.keys(errors).length ? 'Please correct the highlighted fields.' : save.error.message)}</Alert>}
                        {shown.length === 0 && <Typography variant="body2" color="text.secondary">This certificate prints no details that can be corrected here.</Typography>}
                        {/* the register's own section headings, keeping only the fields this certificate prints */}
                        {sections(editable).map((g) => ({ ...g, fields: g.fields.filter((f) => usedKeys.includes(f.key)) })).filter((g) => g.fields.length > 0).map((s, i) => (
                          <Fragment key={i}>
                            {i > 0 && <Divider sx={{ my: 1.5 }} />}
                            {s.title && <Typography variant="overline" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>{s.title}</Typography>}
                            <Stack spacing={1.5}>
                              {s.fields.map((f: FieldDef) => (
                                <Box key={f.key} data-field={f.key} sx={{
                                  borderRadius: '12px', transition: 'box-shadow .25s ease, background-color .25s ease',
                                  ...(flash.includes(f.key) && { backgroundColor: 'rgba(var(--accent-rgb), 0.12)', boxShadow: '0 0 0 3px rgb(var(--accent-rgb))' }),
                                }}>
                                  <FieldInput field={f} value={draft![f.key]} error={errors[f.key]?.[0]}
                                    refTitle={draft![`${f.key}Title`] as string | null}
                                    onChange={(v) => setDraft((d) => ({ ...d!, [f.key]: v }))} />
                                </Box>
                              ))}
                            </Stack>
                          </Fragment>
                        ))}
                      </Box>
                    )}
                  </>
                )}
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 1.5 }}>
          {save.error
            ? <Typography variant="body2" color="error" sx={{ mr: 'auto' }}>{errors.settings?.[0] ?? errors.party?.[0] ?? (Object.keys(errors).length ? 'Please correct the highlighted fields.' : save.error.message)}</Typography>
            : changed && <Typography variant="body2" color="warning.main" sx={{ mr: 'auto' }}>You have corrected some details: they will be saved in the register.</Typography>}
          <Button onClick={onClose} disabled={save.isPending}>Cancel</Button>
          <Button variant="contained" onClick={() => save.mutate()} disabled={!live || save.isPending}>{save.isPending ? (prior ? 'Updating…' : 'Issuing…') : prior ? (changed ? 'Save & update certificate' : 'Update certificate') : changed ? 'Save & issue' : 'Issue'}</Button>
        </DialogActions>
      </Dialog>
    </>
  )
}

// ------------------------------------------------------------------------------------------------- click → field

// Words that mean the same on a certificate row and in a register's field label.
const SAME: Record<string, string> = {
  family: 'house', male: 'gender', female: 'gender', sex: 'gender', baptized: 'baptised', husband: 'spouse', wife: 'spouse',
  official: 'civil', aalmasthithi: 'athmasthithi',
}
const IGNORE = ['of', 'the', 'and', 'name', 'groom', 'bride', 'bridegroom', 'no', 'by', 'at']
const words = (s: string) => [...new Set(s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/)
  .filter((w) => w.length > 1 && !IGNORE.includes(w)).map((w) => SAME[w] ?? w))]
/** 1 for the same word, 0.6 for the same stem ("baptismal" ~ "baptism"), else 0. */
const wordScore = (a: string, b: string) => (a === b ? 1 : a.length >= 5 && b.length >= 5 && a.slice(0, 5) === b.slice(0, 5) ? 0.6 : 0)
/** "date" is on many rows, so it counts for half ("Date of Baptism" is the baptism date, not the date of birth). */
const weight = (w: string) => (w === 'date' ? 0.5 : 1)

/** The field a certificate row's label stands for (in a bride | groom table, on the side clicked). */
export function matchLabel(label: string, fields: FieldDef[], party: 'groom' | 'bride' | null): string | null {
  const pool = party ? fields.filter((f) => f.key.startsWith(party)) : fields
  const want = words(label)
  // A row headed just "Name": the person's name.
  if (want.length === 0) {
    if (!/\bname\b/i.test(label)) return null
    const pick = ['name', 'petName', 'civilName', `${party}CivilName`].find((k) => pool.some((f) => f.key === k))
    return pick ?? null
  }
  let best: { key: string; score: number; first: number } | null = null
  for (const f of pool) {
    const have = words(f.label)
    if (have.length === 0) continue
    const hits = want.reduce((n, w) => n + weight(w) * Math.max(0, ...have.map((h) => wordScore(w, h))), 0)
    const score = hits / Math.max(want.length, have.length)
    const first = have.includes(want[0]) ? 1 : 0     // ties go to the field that has the row's first word
    if (hits > 0 && (!best || score > best.score || (score === best.score && first > best.first))) best = { key: f.key, score, first }
  }
  if (!best) return null
  return best.score >= 0.34 || (best.first === 1 && want.length === 1) ? best.key : null
}

/** The field's value as the certificate prints it ('' when empty). */
function printed(f: FieldDef, r: RecordData): string {
  const x = r[f.key]
  if (x === null || x === undefined || x === '' || typeof x === 'boolean') return ''
  if (f.type === 'Date') return dt(x)
  if (f.type === 'Sex') return sexLabel(x)
  if (f.type === 'Reference') return String(r[`${f.key}Title`] ?? '')
  return String(x).trim()
}

/**
 * Which fields a clicked part of the certificate shows. In a table row: by the row's label (and, in a bride | groom table,
 * the column clicked) — checked against every certificate layout. In a sentence (e.g. the conduct certificate): the
 * fields whose values appear in it, longest first.
 */
export function fieldsFor(el: HTMLElement, fields: FieldDef[], r: RecordData): string[] {
  const row = el.closest('tr')
  if (row) {
    const cells = [...row.cells]
    const cell = el.closest('td') as HTMLTableCellElement | null
    const party = cells.length === 3 && cells[1]?.innerText.trim() !== ':' && cell
      ? (cell.cellIndex === 1 ? 'groom' : cell.cellIndex === 2 ? 'bride' : null)
      : null
    const key = matchLabel(cells[0]?.innerText ?? '', fields, party)
    if (key) return [key]
  }
  const text = el.innerText.trim()
  if (!text) return []
  const exact = fields.filter((f) => printed(f, r) && printed(f, r) === text)
  if (exact.length) return exact.map((f) => f.key)
  return fields.filter((f) => printed(f, r).length > 1 && text.includes(printed(f, r)))
    .sort((x, y) => printed(y, r).length - printed(x, r).length).map((f) => f.key)
}
