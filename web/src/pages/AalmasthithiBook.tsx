import { useEffect, useRef, useState } from 'react'
import { Link as RouterLink, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Alert, Autocomplete, Box, Button, Card, CardContent, Checkbox, FormControlLabel, MenuItem, Stack, Switch, TextField, Typography,
} from '@mui/material'
import { ArrowLeft, BookOpen, Eye, PanelLeftClose, PanelLeftOpen, Printer } from 'lucide-react'
import { api, qs } from '../api'
import { Loading, PageHeader } from '../components/common'

interface FamilyPick { id: string; familyNo: number | null; name: string; headPerson: string | null }
interface Ward { id: string; wardNo: number; name: string }
type Order = 'ward' | 'number' | 'name'
type Kind = 'book' | 'booklets'

/**
 * Two printouts of the families, as PDF files that open in Adobe Acrobat Reader with its Print window (as in the old system):
 *  • Athmasthithi book: the parish's copy. A4 landscape, a cover, then one family per page (its details and all its members,
 *    even ten or more, on that one page), page numbers. 500 families = 501 pages.
 *  • Athmasthithi booklet (opened from a family's page): for that family to keep. Everything on the family's Aalmasthithi certificate, on half-A4 pages in
 *    folding order (A4 landscape sheets printed on both sides, folded in the middle).
 * The same choice of families for both; the text size can be changed.
 */
export default function AalmasthithiBook() {
  const [sp] = useSearchParams()
  const fromWard = sp.get('ward')
  // opened from a family's page (?family=<id>&name=…): that family's Athmasthithi booklet; otherwise the parish's book
  const familyId = sp.get('family')
  const familyName = sp.get('name') ?? 'this family'
  const kind: Kind = familyId ? 'booklets' : 'book'
  const wards = useQuery({ queryKey: ['wards-all'], queryFn: () => api.get<Ward[]>('/wards') })
  // ---- which families
  const [wardIds, setWardIds] = useState<string[]>(fromWard ? [fromWard] : [])
  const [none, setNone] = useState(false)
  const [status, setStatus] = useState<'Active' | 'all'>('Active')
  const [picked, setPicked] = useState<FamilyPick[]>([])
  const [order, setOrder] = useState<Order>('ward')
  // ---- how
  const [font, setFont] = useState(18)
  const [cover, setCover] = useState(true)
  // the booklet: leave out the lines that have nothing filled in (remembered on this computer)
  const [hideEmpty, setHideEmpty] = useState(() => localStorage.getItem('cdms.bookletHideEmpty') === '1')
  const [title, setTitle] = useState('Athmasthithi Book')

  const allIds = (wards.data ?? []).map((w) => w.id)
  const allWards = !none && wardIds.length === 0
  const chosenWards = allWards ? allIds : none ? [] : wardIds
  const chooseWards = (list: string[]) => {
    if (list.length === 0) { setWardIds([]); setNone(true) } else if (list.length === allIds.length) { setWardIds([]); setNone(false) } else { setWardIds(list); setNone(false) }
  }
  const pickList = useQuery({
    queryKey: ['report-families', 'all-for-pick', status],
    queryFn: () => api.get<FamilyPick[]>(`/reports/families${qs({ status, noWard: true })}`),
  })
  // how many families the choice gives
  const chosen = useQuery({
    queryKey: ['report-families', 'chosen', wardIds, status],
    queryFn: () => api.get<FamilyPick[]>(`/reports/families${qs({ wardIds: wardIds.join(','), status, noWard: wardIds.length === 0 })}`),
    enabled: !none,
  })
  const count = familyId ? 1 : picked.length ? picked.length : none ? 0 : chosen.data?.length ?? 0

  const query = (print: boolean) => familyId
    ? qs({ ids: familyId, font, print, hideEmpty })
    : qs({
      wardIds: wardIds.join(','), status, noWard: wardIds.length === 0, ids: picked.map((p) => p.id).join(','),
      order, title, cover, font, print,
    })
  const path = kind === 'book' ? '/api/reports/athmasthithi.pdf' : '/api/reports/family-booklets.pdf'

  // ---- Print: the PDF (it asks Adobe to print when opened). Preview: the same PDF shown here, without printing.
  const [busy, setBusy] = useState<'print' | 'preview' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [panelOpen, setPanelOpen] = useState(true)
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])
  // the preview follows every change by itself (after a short pause, so typing a title doesn't rebuild it on each key)
  const previewKey = count > 0 ? `${path}${query(false)}` : ''
  const lastPreview = useRef('')
  useEffect(() => {
    if (!previewKey) { setPreview(null); return }
    const t = window.setTimeout(() => { lastPreview.current = previewKey; void fetchPdf(false) }, 700)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewKey])
  async function fetchPdf(print: boolean) {
    const key = `${path}${query(print)}`
    setBusy(print ? 'print' : 'preview'); setError(null)
    try {
      const res = await fetch(key)
      if (!res.ok) throw new Error(`The PDF could not be made (${res.status}).`)
      const url = URL.createObjectURL(await res.blob())
      if (!print) { if (key === lastPreview.current) setPreview(url); else URL.revokeObjectURL(url); return }
      const a = document.createElement('a')
      a.href = url
      a.download = kind === 'book' ? `Athmasthithi-book-${new Date().toISOString().slice(0, 10)}.pdf` : `Athmasthithi-booklet-${familyName.replace(/[^A-Za-z0-9]+/g, '-')}.pdf`
      document.body.appendChild(a); a.click(); a.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (e) { setError((e as Error).message) } finally { setBusy(null) }
  }

  if (wards.isLoading) return <Loading />

  return (
    <>
      {familyId
        ? <Button component={RouterLink} to={`/families/${familyId}`} startIcon={<ArrowLeft size={17} />} sx={{ mb: 1, ml: -0.5 }}>Back to the family</Button>
        : <Button component={RouterLink} to={`/families${fromWard ? `?ward=${fromWard}` : ''}`} startIcon={<ArrowLeft size={17} />} sx={{ mb: 1, ml: -0.5 }}>Back to Families</Button>}
      <PageHeader title={kind === 'book' ? 'Print Athmasthithi book' : `Print Athmasthithi booklet: ${familyName}`}
        subtitle="Opens in Adobe Acrobat Reader with its Print window, as in the old system." />
      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', lg: panelOpen ? '380px 1fr' : '1fr' }, alignItems: 'start' }}>
        <Card sx={{ display: panelOpen ? undefined : 'none' }}>
          <CardContent>
            <Stack spacing={1.6}>
              <Typography variant="body2" color="text.secondary">
                {kind === 'book'
                  ? 'The parish copy: A4 landscape, one family per page with all its members, a cover and page numbers.'
                  : 'For the family to keep: everything on its Aalmasthithi certificate, as a booklet. Two pages on each side of an A4 landscape sheet; print on both sides (flip on the short edge) and fold in the middle.'}
              </Typography>

              {kind === 'book' && <>
              <Typography variant="overline" color="text.secondary">Which families</Typography>
              <TextField select label="Wards" value={chosenWards} disabled={picked.length > 0} sx={{ mt: '0 !important' }}
                slotProps={{ select: { multiple: true, renderValue: () => allWards ? 'All wards' : chosenWards.length === 0 ? 'No ward chosen' : `${chosenWards.length} of ${allIds.length} wards` } }}
                onChange={(e) => chooseWards(typeof e.target.value === 'string' ? e.target.value.split(',') : (e.target.value as unknown as string[]))}>
                {(wards.data ?? []).map((w) => (
                  <MenuItem key={w.id} value={w.id}><Checkbox size="small" checked={chosenWards.includes(w.id)} sx={{ p: 0.5, mr: 1 }} />{w.wardNo}. {w.name}</MenuItem>
                ))}
              </TextField>
              <Stack direction="row" spacing={1}>
                <Button size="small" variant="outlined" onClick={() => chooseWards(allIds)} disabled={allWards || picked.length > 0}>Select all</Button>
                <Button size="small" variant="outlined" onClick={() => chooseWards([])} disabled={chosenWards.length === 0 || picked.length > 0}>Unselect all</Button>
              </Stack>
              <TextField select label="Families" value={status} disabled={picked.length > 0} onChange={(e) => setStatus(e.target.value as 'Active' | 'all')}>
                <MenuItem value="Active">Current families</MenuItem>
                <MenuItem value="all">All families (also transferred)</MenuItem>
              </TextField>
              <Autocomplete multiple options={pickList.data ?? []} value={picked} disableCloseOnSelect
                getOptionLabel={(f) => `${f.familyNo ? `${f.familyNo}. ` : ''}${f.name}${f.headPerson ? ` (${f.headPerson})` : ''}`}
                isOptionEqualToValue={(a, b) => a.id === b.id} onChange={(_, v) => setPicked(v)}
                renderInput={(p) => <TextField {...p} label="Only these families (optional)" placeholder={picked.length ? '' : 'Type a family name…'} />} />
              <TextField select label="Order" value={order} onChange={(e) => setOrder(e.target.value as Order)}>
                <MenuItem value="ward">By ward, then family number</MenuItem>
                <MenuItem value="number">By family number</MenuItem>
                <MenuItem value="name">By family name</MenuItem>
              </TextField>
              </>}

              <Typography variant="overline" color="text.secondary">Appearance</Typography>
              <TextField select label="Text size" value={font} onChange={(e) => setFont(Number(e.target.value))} sx={{ mt: '0 !important' }}
                helperText={kind === 'book' ? 'A very large family is printed a little smaller so that it stays on its one page.' : undefined}>
                {[14, 16, 18, 20, 22].map((n) => <MenuItem key={n} value={n}>{n}{n === 18 ? ' (easy to read)' : ''}</MenuItem>)}
              </TextField>
              {kind === 'booklets' && (
                <FormControlLabel sx={{ mt: '4px !important' }}
                  control={<Switch checked={hideEmpty} onChange={(e) => { setHideEmpty(e.target.checked); localStorage.setItem('cdms.bookletHideEmpty', e.target.checked ? '1' : '0') }} />}
                  label={<span>Leave out empty lines<Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{hideEmpty ? 'Only the details that are filled in are printed.' : 'Every line is printed; empty ones show “—”.'}</Typography></span>} />
              )}
              {kind === 'book' && (
                <>
                  <FormControlLabel control={<Checkbox checked={cover} onChange={(e) => setCover(e.target.checked)} />} label="Cover page" />
                  {cover && <TextField label="Title on the cover" value={title} onChange={(e) => setTitle(e.target.value)} />}
                </>
              )}

              {kind === 'book' && (
                <Alert severity="success" icon={<BookOpen size={18} />} sx={{ py: 0.5 }}>
                  <b>{count}</b> {count === 1 ? 'family' : 'families'} · <b>{count + (cover && count > 0 ? 1 : 0)}</b> pages
                </Alert>
              )}
              {kind === 'book' && none && picked.length === 0 && <Typography variant="caption" color="warning.main">No ward chosen. Choose wards, or pick particular families.</Typography>}
              <Button variant="contained" size="large" startIcon={<Printer size={18} />} onClick={() => void fetchPdf(true)} disabled={count === 0 || busy === 'print'}>
                {busy === 'print' ? 'Preparing…' : 'Print'}
              </Button>
              <Typography variant="caption" color="text.secondary">
                Print opens the PDF in <b>Adobe Acrobat Reader</b> with its Print window{kind === 'booklets' ? ': choose both sides, flip on the short edge' : ''}.
                First time only: when the file appears in the browser's downloads, choose <b>Always open files of this type</b>.
              </Typography>
              {error && <Alert severity="error">{error}</Alert>}
            </Stack>
          </CardContent>
        </Card>

        {/* the PDF itself, as it will print */}
        <Box>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
            <Button size="small" variant="outlined" onClick={() => setPanelOpen((o) => !o)}
              startIcon={panelOpen ? <PanelLeftClose size={17} /> : <PanelLeftOpen size={17} />}>
              {panelOpen ? 'Hide options' : 'Show options'}
            </Button>
            {!panelOpen && (
              <Button size="small" variant="contained" startIcon={<Printer size={16} />} onClick={() => void fetchPdf(true)} disabled={count === 0 || busy === 'print'}>
                {busy === 'print' ? 'Preparing…' : 'Print'}
              </Button>
            )}
            <Typography variant="caption" color="text.secondary">
              {busy === 'preview' ? 'Updating the preview…' : count === 0 ? '' : 'Preview: updates by itself as you change the options.'}
            </Typography>
          </Stack>
          {preview ? (
            <Box component="iframe" src={preview} title="Preview" sx={{ width: '100%', height: 'calc(100vh - 220px)', minHeight: 520, border: 0, borderRadius: '14px', bgcolor: '#fff', boxShadow: 3 }} />
          ) : (
            <Box sx={{ p: 4, borderRadius: '14px', border: '1px dashed', borderColor: 'divider', textAlign: 'center', color: 'text.secondary' }}>
              <Eye size={28} style={{ opacity: 0.5 }} />
              <Typography sx={{ mt: 1 }}>{count === 0 ? 'Choose wards or families to see the preview.' : 'Preparing the preview…'}</Typography>
            </Box>
          )}
        </Box>
      </Box>
    </>
  )
}
