import { setField } from '../exclusive'
import { Component, Fragment, useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Box, Button, Card, Divider, IconButton, MenuItem, Snackbar, Stack, TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from '@mui/material'
import { MousePointerClick, PanelRightClose, PanelRightOpen, ZoomIn, ZoomOut } from 'lucide-react'
import { SheetEditPopover } from './SheetEditPopover'
import { SignerInput, rememberSigner } from './SignerInput'
import { ApiError, api, qs } from '../api'
import { templates, type CertificateBundle } from '../certificates'
import { FieldInput } from './fields'
import { DateInput } from './DateInput'
import { todayIso } from '../format'
import { Loading, PageHeader } from './common'
import { CertificatePreview, fieldsFor, rank, useSheetOrder } from './CertificatePreview'
import { sections, withLegacyGodparent } from '../pages/ModuleRecord'
import { recordPath, type FieldDef, type ModuleDef, type RecordData } from '../meta'

/**
 * Behind the white certificate: a soft wash of the colour theme's accent (blue on Blue sky / Ocean, orange on Sunset),
 * a little deeper towards the bottom, with a faint light glow at the top; darker in dark mode. The sheet stays white.
 */
export const sheetBackdrop = {
  background: [
    'radial-gradient(120% 60% at 50% 0%, rgba(255,255,255,0.65), transparent 60%)',
    'linear-gradient(165deg, rgba(var(--accent-rgb),0.10) 0%, rgba(var(--accent-rgb),0.20) 55%, rgba(var(--accent-rgb),0.30) 100%)',
  ].join(', '),
  '.dark &': {
    background: [
      'radial-gradient(120% 60% at 50% 0%, rgba(var(--accent-rgb),0.18), transparent 60%)',
      'linear-gradient(165deg, rgba(15,23,42,0.55), rgba(15,23,42,0.85))',
    ].join(', '),
  },
} as const

/** Registers that are entered on the certificate-style editor (every register that prints a certificate). */
export const usesRegisterEditor = (m: ModuleDef) => m.certificates.length > 0 && !['parishioners', 'families'].includes(m.key)

/**
 * New / edit register entry, laid out like issuing a certificate: the register's certificate on the left, drawn live from
 * what is typed, and all the entry's fields on the right. Clicking a line on the certificate finds its field; fields the
 * certificate prints are marked. Save keeps the entry; "Save & issue" saves it and goes on to issue the certificate.
 */
export function RegisterEditor({ m, record, initial }: { m: ModuleDef; record?: RecordData; initial?: Record<string, unknown> }) {
  const nav = useNavigate()
  const qc = useQueryClient()
  const [sp] = useSearchParams()
  const isNew = !record
  const [form, setForm] = useState<Record<string, unknown>>(() => {
    if (record) return { ...record }
    const init: Record<string, unknown> = { ...(initial ?? {}) }
    for (const f of m.fields) {
      const v = sp.get(f.key)
      if (v !== null) init[f.key] = f.type === 'Integer' || f.type === 'Year' || f.type === 'Decimal' ? Number(v) : f.type === 'Bool' ? v === 'true' : v
      const t = sp.get(`${f.key}Title`)
      if (t !== null) init[`${f.key}Title`] = t
    }
    return init
  })

  // ---- which certificate is shown (and for whom, on two-sided ones)
  const [typeKey, setTypeKey] = useState(() => m.certificates.find((t) => t.key === sp.get('cert'))?.key ?? m.certificates[0].key)
  const type = m.certificates.find((t) => t.key === typeKey) ?? m.certificates[0]
  const [party, setParty] = useState<string | null>(() => (type.parties?.includes(sp.get('party') ?? '') ? sp.get('party') : type.parties?.[0]) ?? null)
  const [zoom, setZoom] = useState(0.7)
  // the certificate's signature and date (as in the Issue window): printed on the preview, carried into "Save & issue"
  const [issueDate, setIssueDate] = useState(todayIso())
  const [issuedBy, setIssuedBy] = useState<'Vicar' | 'Asst. Vicar'>('Vicar')
  const [signer, setSigner] = useState<string | null>(null)
  const bundle = useQuery({
    queryKey: ['register-preview', m.key, record?.id ?? 'new', type.key, party],
    queryFn: () => api.get<CertificateBundle>(`/certificates/preview${qs({ type: type.key, recordId: record?.id, party: party ?? undefined })}`),
    gcTime: 0,
  })

  // ---- the fields the certificate prints: recorded while the layout reads the entry
  const read = useRef(new Set<string>())
  const [usedKeys, setUsedKeys] = useState<string[]>([])
  useEffect(() => { read.current = new Set(); setUsedKeys([]) }, [type.key, party])
  const tracked = useMemo(() => new Proxy(form, {
    get(t, k, r) { if (typeof k === 'string') read.current.add(k); return Reflect.get(t, k, r) },
  }), [form])
  useEffect(() => { if (read.current.size !== usedKeys.length) setUsedKeys([...read.current]) })

  // Removed fields (hidden) are never shown; a field left off new entries only shows there if the certificate prints it.
  // (an old confirmation entry with only the combined sponsor: that value in place of the godfather and godmother)
  const visible = withLegacyGodparent(m.fields, record ?? {}).filter((f) => !f.hidden && (!isNew || !f.hideOnNew || usedKeys.includes(f.key)))
  // Family drop-down and house name both shown: keep one box (choose a parish family, or type a family name not in the list)
  // (also the groom's and the bride's family in Betrothal / Marriage): house name key → family drop-down key
  const familyBoxes: Record<string, string> = Object.fromEntries((['', 'groom', 'bride'] as const)
    .map((side) => [side ? `${side}HouseName` : 'houseName', side ? `${side}FamilyId` : 'familyId'])
    .filter(([h, fk]) => visible.some((f) => f.key === h) && visible.some((f) => f.key === fk)))
  const boxedFamily = new Set(Object.values(familyBoxes))
  const oneFamilyBox = 'houseName' in familyBoxes
  const [flash, setFlash] = useState<string[]>([])
  const fieldBox = useRef<HTMLDivElement>(null)
  const sheetRef = useRef<HTMLDivElement>(null)
  const sheetOrder = useSheetOrder(sheetRef, visible, form as RecordData, usedKeys)
  // with one family box, the Family drop-down stands where the family name prints
  const onSheet = visible.filter((f) => usedKeys.includes(f.key)).sort((x, y) => rank(sheetOrder, x.key) - rank(sheetOrder, y.key))
    .map((f) => (familyBoxes[f.key] ? visible.find((x) => x.key === familyBoxes[f.key])! : f))
  // A register with several certificates (Betrothal Forms A–C, Marriage Forms D/E …): the panel shows only the chosen
  // certificate's fields; the others appear when that certificate is chosen (kept as they are meanwhile). A field with an
  // error is still shown so it can be corrected.
  const oneFormOnly = m.certificates.length > 1
  const offSheetAll = visible.filter((f) => !usedKeys.includes(f.key) && !f.readOnly && !boxedFamily.has(f.key))
    .map((f) => (familyBoxes[f.key] ? visible.find((x) => x.key === familyBoxes[f.key])! : f))   // the family box where the house name would be   // read-only (filled in on save) boxes are not listed
  function onSheetClick(e: MouseEvent) {
    const el = (e.target as HTMLElement).closest('td, p, div') as HTMLElement | null
    if (!el) return
    // the date, seal and signature at the foot: the date of issue, who signs and the name
    const isFoot = !!el.closest('.cert-footer')
    const keys = isFoot ? ['_signature'] : fieldsFor(el, visible.filter((f) => !f.readOnly), form as RecordData)
    // open the small editor right on the clicked line (and, if the side panel is open, show the field there too)
    if (keys.length === 0) return       // a line not taken from the entry (heading, fixed text): nothing to edit
    setEdit({ anchor: el, keys, snapshot: { form, issueDate, issuedBy, signer } })
    if (!panelOpen) return
    setFlash(keys)
    fieldBox.current?.querySelector<HTMLElement>(`[data-field="${keys[0]}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    window.setTimeout(() => setFlash((f) => (f === keys ? [] : f)), 2600)
  }
  // ---- the editor on the certificate, and the side panel with every field (closed by default; remembered)
  const [edit, setEdit] = useState<{ anchor: HTMLElement; keys: string[]; snapshot: { form: Record<string, unknown>; issueDate: string; issuedBy: 'Vicar' | 'Asst. Vicar'; signer: string | null } } | null>(null)
  // the fields panel is open whenever the page opens ("Hide all fields" closes it for now)
  const [panelOpen, setPanelOpen] = useState(true)
  const togglePanel = () => setPanelOpen((o) => !o)
  function cancelEdit() {
    if (edit) { setForm(edit.snapshot.form); setIssueDate(edit.snapshot.issueDate); setIssuedBy(edit.snapshot.issuedBy); setSigner(edit.snapshot.signer) }
    setEdit(null)
  }

  // ---- save (and optionally go on to issue the certificate)
  const [saved, setSaved] = useState(false)
  const [issueFor, setIssueFor] = useState<string | null>(null)
  const save = useMutation({
    mutationFn: (_issue: boolean) => {
      const body = Object.fromEntries(m.fields.filter((f) => !f.readOnly).map((f) => [f.key, form[f.key] ?? null]))
      return isNew ? api.post<{ id: string; notes?: string[] }>(`/m/${m.key}`, body) : api.put<{ id: string; notes?: string[] }>(`/m/${m.key}/${record!.id}`, body)
    },
    onSuccess: (res, issue) => {
      qc.invalidateQueries({ queryKey: ['m', m.key] })
      qc.invalidateQueries({ queryKey: ['lookup'] })
      qc.invalidateQueries({ queryKey: ['stats'] })
      setSaved(true)
      if (res.notes?.length) window.dispatchEvent(new CustomEvent('app-notify', { detail: res.notes }))
      rememberSigner(signedBy)
      if (issue) { setIssueFor(res.id); return }
      const back = sp.get('returnTo')
      nav(back && back.startsWith('/') ? back : recordPath(m, res.id), { replace: true })
    },
  })
  const errors = save.error instanceof ApiError ? save.error.fieldErrors : {}
  const offSheet = offSheetAll.filter((f) => !oneFormOnly || !!errors[f.key])
  // The Registration No. is never filled in by itself, and may be left empty.
  function trySave(issue: boolean) {
    save.mutate(issue)
  }
  // a field the server refused: open the side panel, where the field shows its message
  useEffect(() => { if (save.error && Object.keys(errors).length) setPanelOpen(true) }, [save.error])   // eslint-disable-line react-hooks/exhaustive-deps
  const title = isNew ? `New ${m.singular.toLowerCase()}` : `Edit: ${(record!._title as string) || m.singular}`

  const Template = templates[type.key]
  const b = bundle.data
  // the signer's name is not filled in beforehand: typed, or chosen from the names typed before on this computer
  const signedBy = signer ?? ''
  const live: CertificateBundle | null = b
    ? { ...b, source: tracked as RecordData, certificate: { ...b.certificate, party: party as 'Groom' | 'Bride' | null, signedBy, issuedBy, issueDate } }
    : null

  // Choosing a member (or a family) in a drop-down fills that person's details into the entry, as when the entry is
  // started from the member's page, so they print on the certificate. Groom / Bride: only that side is filled.
  // The groom's / bride's family may be from another parish: a family name typed that is not in the list goes into
  // that side's house name (printed on the certificate) and the link stays empty.
  // The same for a single person's register (Baptism …): the Family drop-down and the house name are one box.
  function outsideFamily(f: FieldDef) {
    const mm = /^(groom|bride)?(FamilyId|familyId)$/.exec(f.key)
    if (!mm || (!mm[1] && !oneFamilyBox)) return undefined
    const houseKey = mm[1] ? `${mm[1]}HouseName` : 'houseName'
    return {
      value: form[f.key] ? null : (form[houseKey] as string | null) ?? null,
      onChange: (text: string | null) => setForm((x) => ({ ...x, [f.key]: null, [`${f.key}Title`]: null, [houseKey]: text })),
    }
  }
  async function fillFromLink(f: FieldDef, v: unknown) {
    const m2 = /^(groom|bride)?(ParishionerId|FamilyId)$/i.exec(f.key)
    if (!m2 || typeof v !== 'string' || !v) return
    const side = m2[1]?.toLowerCase() as 'groom' | 'bride' | undefined
    const isMember = /ParishionerId$/i.test(f.key)
    try {
      const data = await api.get<Record<string, unknown>>(`/prefill/${m.key}${qs({ parishionerId: isMember ? v : undefined, familyId: isMember ? undefined : v, side })}`)
      setForm((x) => {
        const next = { ...x }
        for (const [k, val] of Object.entries(data)) {
          if (k === f.key || k === `${f.key}Title`) continue
          if (side && !k.startsWith(side) && k !== 'dateOfMarriage') continue      // the other party stays as it is
          if (!side && !isMember && !/^(familyId|houseName)(Title)?$/.test(k)) continue   // a family: just the family and house name
          if (k === 'dateOfMarriage' && x[k]) continue
          next[k] = val
        }
        return next
      })
    } catch { /* a register without pre-filling: the link alone is kept */ }
  }
  const issueInputs = (
    <>
      <DateInput label="Date of issue" value={issueDate} onChange={(v) => setIssueDate(v ?? todayIso())} />
      <TextField select label="Signed by" value={issuedBy} onChange={(e) => { setIssuedBy(e.target.value as 'Vicar' | 'Asst. Vicar'); setSigner(null) }}>
        <MenuItem value="Vicar">Vicar</MenuItem>
        <MenuItem value="Asst. Vicar">Asst. Vicar</MenuItem>
      </TextField>
      <SignerInput label={issuedBy === 'Vicar' ? "Vicar's name" : "Asst. Vicar's name"} value={signedBy} onChange={setSigner} />
    </>
  )
  const fieldInput = (f: FieldDef, printed: boolean) => familyBoxes[f.key] ? null : (
    <Box key={f.key} data-field={f.key} sx={{
      position: 'relative', borderRadius: '12px', transition: 'box-shadow .25s ease, background-color .25s ease',
      ...(printed && { '&::before': { content: '""', position: 'absolute', left: -10, top: 10, bottom: 10, width: 3, borderRadius: 2, bgcolor: 'rgba(var(--accent-rgb), 0.7)' } }),
      ...(flash.includes(f.key) && { backgroundColor: 'rgba(var(--accent-rgb), 0.12)', boxShadow: '0 0 0 3px rgb(var(--accent-rgb))' }),
    }}>
      <FieldInput field={boxedFamily.has(f.key) ? { ...f, label: f.key === 'familyId' ? 'Family Name' : f.label.replace(/'s family$/, "'s family name") } : f} value={form[f.key]} error={errors[f.key]?.[0]} record={form}
        refTitle={form[`${f.key}Title`] as string | null}
        onChange={(v) => { setForm((x) => setField(x, f.key, v)); void fillFromLink(f, v) }}
        freeText={outsideFamily(f)} />
    </Box>
  )

  return (
    <>
      <PageHeader title={title} />
      <Card component="form" onSubmit={(e) => { e.preventDefault(); trySave(false) }}
        sx={{ display: 'flex', flexDirection: 'column', height: { md: 'calc(100vh - 200px)' }, minHeight: { md: 560 }, overflow: 'hidden' }}>
        <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: { xs: 'column', md: 'row' } }}>
        {/* ---- the certificate, live; click a line to edit it */}
        <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', ...sheetBackdrop }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', px: 2, py: 1, bgcolor: 'rgba(255,255,255,0.55)', backdropFilter: 'blur(10px)', borderBottom: '1px solid rgba(var(--accent-rgb),0.18)', '.dark &': { bgcolor: 'rgba(15,23,42,0.6)' }, flexWrap: 'wrap', rowGap: 1 }}>
            {m.certificates.length > 1
              ? (
                <TextField select size="small" label="Certificate" value={type.key} sx={{ minWidth: 260 }}
                  onChange={(e) => { const t = m.certificates.find((x) => x.key === e.target.value)!; setTypeKey(t.key); setParty(t.parties?.[0] ?? null) }}>
                  {m.certificates.map((t) => <MenuItem key={t.key} value={t.key}>{t.name}</MenuItem>)}
                </TextField>
              )
              : <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{type.name}</Typography>}
            {type.parties && (
              <ToggleButtonGroup size="small" exclusive value={party} onChange={(_, v) => v && setParty(v)}>
                {type.parties.map((p) => <ToggleButton key={p} value={p} sx={{ px: 1.5 }}>{p}</ToggleButton>)}
              </ToggleButtonGroup>
            )}
            <Box sx={{ flex: 1 }} />
            <Typography variant="caption" sx={{ color: 'text.secondary', display: { xs: 'none', lg: 'flex' }, alignItems: 'center', gap: 0.5 }}>
              <MousePointerClick size={14} /> Click a line to edit it
            </Typography>
            <Tooltip title="Smaller"><IconButton size="small" onClick={() => setZoom((z) => Math.max(0.4, +(z - 0.1).toFixed(2)))}><ZoomOut size={17} /></IconButton></Tooltip>
            <Typography variant="caption" sx={{ minWidth: 34, textAlign: 'center' }}>{Math.round(zoom * 100)}%</Typography>
            <Tooltip title="Larger"><IconButton size="small" onClick={() => setZoom((z) => Math.min(1.3, +(z + 0.1).toFixed(2)))}><ZoomIn size={17} /></IconButton></Tooltip>
            <Button size="small" variant={panelOpen ? 'contained' : 'outlined'} onClick={togglePanel}
              startIcon={panelOpen ? <PanelRightClose size={16} /> : <PanelRightOpen size={16} />}>
              {panelOpen ? 'Hide all fields' : 'All fields'}
            </Button>
          </Stack>
          <Box sx={{ flex: 1, overflow: 'auto', py: 3, minHeight: { xs: 420, md: 0 } }}>
            {bundle.isLoading ? <Loading />
              : bundle.error || !live ? <Box sx={{ p: 3 }}><Alert severity="warning">The certificate preview could not be prepared ({bundle.error?.message ?? 'unknown error'}). You can still fill in and save the entry.</Alert></Box>
                : !Template ? <Box sx={{ p: 3 }}><Alert severity="info">This certificate has no printed layout.</Alert></Box>
                  : (
                    <Box ref={sheetRef} onClick={onSheetClick} sx={{
                      zoom, width: 'fit-content', mx: 'auto', bgcolor: '#fff', colorScheme: 'light', borderRadius: '2px', cursor: 'pointer',
                      boxShadow: '0 1px 2px rgba(0,0,0,0.08), 0 18px 50px -14px rgba(var(--accent-rgb),0.45)',
                      '& tr:hover td, & p:hover': { backgroundColor: 'rgba(28,126,214,0.08)' },
                    }}>
                      <SheetGuard key={type.key + (party ?? '')}><Template b={live} s={live.source!} /></SheetGuard>
                    </Box>
                  )}
          </Box>
        </Box>

        {/* ---- every field of the entry (side panel, opened with "All fields") */}
        <Box sx={{ width: { xs: '100%', md: 440 }, flexShrink: 0, display: panelOpen ? 'flex' : 'none', flexDirection: 'column', borderLeft: { md: 1 }, borderTop: { xs: 1, md: 0 }, borderColor: 'divider', minHeight: 0 }}>
          <Box ref={fieldBox} sx={{ flex: 1, overflow: 'auto', p: 2.5 }}>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 1.5 }}>
              <Box component="span" sx={{ width: 3, height: 14, borderRadius: 2, bgcolor: 'rgb(var(--accent-rgb))' }} />
              Marked fields are printed on the certificate.
            </Typography>
            {save.error && <Alert severity="error" sx={{ mb: 1.5 }}>{Object.keys(errors).length ? 'Please correct the highlighted fields.' : save.error.message}</Alert>}
            {/* the details the certificate prints, in its order (line by line), then the entry's other details */}
            {onSheet.length > 0 && (
              <>
                <Typography variant="overline" color="text.secondary" sx={{ display: 'block', mb: 0.75 }}>On the certificate</Typography>
                <Stack spacing={1.5}>{onSheet.map((f) => fieldInput(f, true))}</Stack>
              </>
            )}
            {sections(offSheet).filter((g) => g.fields.length > 0).map((g, i) => (
              <Fragment key={i}>
                {(i > 0 || onSheet.length > 0) && <Divider sx={{ my: 1.75 }} />}
                {(g.title || onSheet.length > 0) && <Typography variant="overline" color="text.secondary" sx={{ display: 'block', mb: 0.75 }}>{i === 0 && onSheet.length > 0 ? `Other details${g.title ? ` · ${g.title}` : ''}` : g.title}</Typography>}
                <Stack spacing={1.5}>{g.fields.map((f) => fieldInput(f, false))}</Stack>
              </Fragment>
            ))}
            <Divider sx={{ my: 1.75 }} />
            {/* the signature and date printed at the foot of the certificate (not part of the register entry) */}
            <Typography variant="overline" color="text.secondary" sx={{ display: 'block', mb: 0.75 }}>Issue</Typography>
            <Stack spacing={1.5} data-field="_signature" sx={{
              position: 'relative', borderRadius: '12px', transition: 'box-shadow .25s ease, background-color .25s ease',
              '&::before': { content: '""', position: 'absolute', left: -10, top: 10, bottom: 10, width: 3, borderRadius: 2, bgcolor: 'rgba(var(--accent-rgb), 0.7)' },
              ...(flash.includes('_signature') && { backgroundColor: 'rgba(var(--accent-rgb), 0.12)', boxShadow: '0 0 0 3px rgb(var(--accent-rgb))' }),
            }}>
              {issueInputs}
            </Stack>
          </Box>
        </Box>
        </Box>
        <Stack direction="row" spacing={1} sx={{ px: 2.5, py: 1.5, borderTop: 1, borderColor: 'divider', justifyContent: 'flex-end', alignItems: 'center', bgcolor: 'background.paper' }}>
            {save.error && <Typography variant="body2" color="error" sx={{ mr: 'auto' }}>{Object.keys(errors).length ? 'Please correct the highlighted fields (opened on the right).' : save.error.message}</Typography>}
            <Button onClick={() => nav(-1)} disabled={save.isPending}>Cancel</Button>
            <Button variant="outlined" disabled={save.isPending} onClick={() => trySave(true)}>Save &amp; issue</Button>
            <Button type="submit" variant="contained" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save'}</Button>
        </Stack>
      </Card>
      <SheetEditPopover anchor={edit?.anchor ?? null} onDone={() => setEdit(null)} onCancel={cancelEdit}
        title={edit?.keys[0] === '_signature' ? 'Date and signature' : edit && edit.keys.length > 1 ? 'Edit these details' : undefined}>
        {edit && (edit.keys[0] === '_signature' ? issueInputs
            : edit.keys.map((k) => familyBoxes[k] ?? k).map((k) => { const f = visible.find((x) => x.key === k); return f ? <Fragment key={k}>{fieldInput(f, false)}</Fragment> : null }))}
      </SheetEditPopover>
      <Snackbar open={saved} autoHideDuration={2500} onClose={() => setSaved(false)} message="Saved" />
      {issueFor && (
        <CertificatePreview type={type} module={m.key} recordId={issueFor} party={party} initialIssue={{ issueDate, issuedBy, signedBy: signer }}
          onClose={() => nav(recordPath(m, issueFor), { replace: true })} />
      )}
    </>
  )
}

/** A half-filled entry must never break the page: if the layout cannot draw it yet, say so instead. */
class SheetGuard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    return this.state.failed
      ? <Box sx={{ p: 4, bgcolor: '#fff', width: 600 }}><Alert severity="info">The certificate preview will appear once more details are filled in.</Alert></Box>
      : this.props.children
  }
}
