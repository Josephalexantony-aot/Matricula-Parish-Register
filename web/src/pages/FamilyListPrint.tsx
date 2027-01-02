import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { useQuery } from '@tanstack/react-query'
import { Link as RouterLink, useSearchParams } from 'react-router-dom'
import {
  Alert, Box, Button, Card, Checkbox, Chip, Divider, FormControlLabel, IconButton, MenuItem, Stack, Switch, TextField, Tooltip, Typography,
} from '@mui/material'
import { ArrowDown, ArrowLeft, ArrowUp, Download, Plus, Printer, RotateCcw, X } from 'lucide-react'
import { api, qs, type Settings } from '../api'
import { PageHeader } from '../components/common'
import { fmtDateOf } from '../format'
import { PREVIEW_ROWS, PreviewNote, usePrinting } from '../components/printing'

// ----------------------------------------------------------------------------- data

interface FamilyRow {
  id: string; familyNo: number | null; name: string; nameMalayalam: string | null; headPerson: string | null
  houseNo: string | null; place: string | null; phone: string | null; address: string | null; status: string; aadhaarNo: string | null
  wardId: string | null; wardNo: number | null; wardName: string | null; members: number
}
interface WardRow { id: string; wardNo: number; name: string }

/** Columns that come from the family record. "blank" columns are empty, for writing in by hand. */
const SOURCES = {
  sl: { label: 'Sl. No.', weight: 1, value: (_f: FamilyRow, i: number) => String(i + 1) },
  familyNo: { label: 'Family No.', weight: 1.5, value: (f: FamilyRow) => f.familyNo?.toString() ?? '' },
  name: { label: 'Family name', weight: 4, value: (f: FamilyRow) => f.name },
  nameMalayalam: { label: 'Family name (Malayalam)', weight: 4, value: (f: FamilyRow) => f.nameMalayalam ?? '' },
  headPerson: { label: 'Head of family', weight: 4, value: (f: FamilyRow) => f.headPerson ?? '' },
  ward: { label: 'Ward', weight: 3, value: (f: FamilyRow) => wardLabel(f) },
  houseNo: { label: 'House No.', weight: 1.5, value: (f: FamilyRow) => f.houseNo ?? '' },
  place: { label: 'Place', weight: 3, value: (f: FamilyRow) => f.place ?? '' },
  phone: { label: 'Phone', weight: 2.5, value: (f: FamilyRow) => f.phone ?? '' },
  aadhaar: { label: 'Aadhaar No.', weight: 2.8, value: (f: FamilyRow) => f.aadhaarNo ?? '' },
  members: { label: 'Members', weight: 1.5, value: (f: FamilyRow) => String(f.members) },
  address: { label: 'Address', weight: 5, value: (f: FamilyRow) => (f.address ?? '').replace(/\s*\n\s*/g, ', ') },
} as const
type SourceKey = keyof typeof SOURCES

interface Column { id: string; source: SourceKey | 'blank'; label: string; weight: number }

interface Config {
  title: string
  note: string
  /** The wards chosen; empty = all wards (and families without a ward), unless `noWards`. */
  wardIds: string[]
  /** "Unselect all": no ward chosen, so no families are listed. */
  noWards?: boolean
  status: 'Active' | 'all' | 'TransferredOut' | 'TempTransferred'
  groupByWard: boolean
  pageBreakPerWard: boolean
  totalRow: boolean
  showParish: boolean
  showDate: boolean
  orientation: 'portrait' | 'landscape'
  rowHeight: 'compact' | 'normal' | 'writing'
  fontSize: number
  columns: Column[]
  /** the one-time swap of a saved Place column for Aadhaar No. is done */
  aadhaarDefault?: boolean
}

const uid = () => Math.random().toString(36).slice(2, 9)
const col = (source: SourceKey): Column => ({ id: uid(), source, label: SOURCES[source].label, weight: SOURCES[source].weight })

const DEFAULTS: Config = {
  title: 'Family list',
  note: '',
  wardIds: [],
  noWards: false,
  status: 'Active',
  groupByWard: true,
  pageBreakPerWard: true,
  totalRow: true,
  showParish: true,
  showDate: true,
  orientation: 'portrait',
  rowHeight: 'writing',
  fontSize: 10,
  columns: [col('sl'), col('familyNo'), col('name'), col('headPerson'), col('aadhaar'), { id: uid(), source: 'blank', label: 'Amount', weight: 2.5 }],
  aadhaarDefault: true,
}

const STORAGE = 'cdms.familyList.v1'
/** Relative column widths (share of the page width). */
const WIDTHS: [number, string][] = [[1, 'XS'], [1.5, 'S'], [2, 'S+'], [2.5, 'M'], [3, 'M+'], [4, 'L'], [5, 'XL'], [6, 'XXL']]
const ROW_MM: Record<Config['rowHeight'], number> = { compact: 6, normal: 8, writing: 11 }

function wardLabel(f: { wardNo: number | null; wardName: string | null }) {
  return f.wardNo != null ? `${f.wardNo}. ${f.wardName ?? ''}` : 'No ward'
}

function loadConfig(): Config {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE) ?? 'null') as Partial<Config> | null
    if (!saved) return DEFAULTS
    let columns = saved.columns?.length ? saved.columns : DEFAULTS.columns
    // Once (Jan 2027): Aadhaar No. becomes a default column. A saved Place column is swapped for it in the same
    // position; otherwise it is put after the head of family (or the family name). Place stays under "Add a column".
    if (!saved.aadhaarDefault && !columns.some((c) => c.source === 'aadhaar')) {
      if (columns.some((c) => c.source === 'place')) columns = columns.map((c) => (c.source === 'place' ? col('aadhaar') : c))
      else {
        const after = ['headPerson', 'name', 'familyNo', 'sl'].map((k) => columns.findIndex((c) => c.source === k)).find((i) => i >= 0) ?? columns.length - 1
        columns = [...columns.slice(0, after + 1), col('aadhaar'), ...columns.slice(after + 1)]
      }
    }
    return { ...DEFAULTS, ...saved, columns, aadhaarDefault: true }
  } catch { return DEFAULTS }
}

// ----------------------------------------------------------------------------- page

/** Printable / downloadable family list with user-chosen columns (e.g. a ward collection sheet). */
export default function FamilyListPrint() {
  const printing = usePrinting()
  // Opened from Families (…/family-list?ward=<id>, or ?ward= for all wards): start with the ward chosen there.
  // Opened from elsewhere (no ?ward): the last choice made on this page.
  const [sp] = useSearchParams()
  const fromWard = sp.get('ward')
  // Back goes to where the list was opened from: the ward's page, or Families
  const from = sp.get('from')
  const backTo = from === 'ward' && fromWard ? { to: `/m/wards/${fromWard}`, label: 'Back to the ward' }
    : from === 'wards' ? { to: '/m/wards', label: 'Back to Wards' }
    : from === 'home' ? { to: '/', label: 'Back to Home' }
      : { to: `/families${fromWard ? `?ward=${fromWard}` : ''}`, label: 'Back to Families' }
  const [cfg, setCfg] = useState<Config>(() => {
    const c = loadConfig()
    return fromWard === null ? c : { ...c, wardIds: fromWard ? [fromWard] : [], noWards: false }
  })
  useEffect(() => { localStorage.setItem(STORAGE, JSON.stringify(cfg)) }, [cfg])
  const set = <K extends keyof Config>(k: K, v: Config[K]) => setCfg((c) => ({ ...c, [k]: v }))

  const settings = useQuery({ queryKey: ['settings'], queryFn: () => api.get<Settings>('/settings') })
  const wards = useQuery({ queryKey: ['wards-all'], queryFn: () => api.get<WardRow[]>('/wards') })
  const families = useQuery({
    queryKey: ['report-families', cfg.wardIds, cfg.status, !!cfg.noWards],
    enabled: !cfg.noWards,
    queryFn: () => api.get<FamilyRow[]>(`/reports/families${qs({ wardIds: cfg.wardIds.join(','), status: cfg.status, noWard: cfg.wardIds.length === 0 })}`),
  })

  // "Unselect all": no ward chosen, so nothing is listed (the empty choice must not fall back to "all wards")
  const shownFamilies = useMemo(() => (cfg.noWards ? [] : families.data ?? []), [cfg.noWards, families.data])
  const groups = useMemo(() => {
    const rows = shownFamilies
    if (!cfg.groupByWard) return [{ key: 'all', heading: null as string | null, rows }]
    const map = new Map<string, { key: string; heading: string; rows: FamilyRow[] }>()
    for (const f of rows) {
      const key = f.wardId ?? 'none'
      if (!map.has(key)) map.set(key, { key, heading: f.wardNo != null ? `Ward ${f.wardNo} · ${f.wardName ?? ''}` : 'Families without a ward', rows: [] })
      map.get(key)!.rows.push(f)
    }
    return [...map.values()]
  }, [shownFamilies, cfg.groupByWard])

  // the preview shows the first rows only; every family is printed
  const total = groups.reduce((n, g) => n + g.rows.length, 0)
  const previewGroups = useMemo(() => {
    let left = PREVIEW_ROWS
    return groups.map((g) => { const rows = g.rows.slice(0, Math.max(0, left)); left -= rows.length; return { ...g, rows } }).filter((g, i) => i === 0 || g.rows.length > 0)
  }, [groups])

  return (
    <>
      <Button component={RouterLink} to={backTo.to} startIcon={<ArrowLeft size={17} />} sx={{ mb: 1, ml: -0.5 }}>
        {backTo.label}
      </Button>
      <PageHeader title="Print family list" subtitle="Choose wards and columns, add blank columns for writing in (e.g. amount collected), then print or download." />
      {/* On wide screens the options and the list scroll separately, each within the window, so a long list
          does not have to be scrolled to its end to reach its sideways scrollbar or the options. */}
      <Box sx={{
        display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', lg: '380px 1fr' }, alignItems: 'start',
        height: { lg: 'calc(100vh - 230px)' }, minHeight: { lg: 420 },
      }}>
        <Box sx={{ height: { lg: '100%' }, overflowY: { lg: 'auto' }, pr: { lg: 0.5 } }}>
          <Options cfg={cfg} set={set} setCfg={setCfg} wards={wards.data ?? []} count={cfg.noWards ? 0 : families.data?.length}
            onPrint={() => window.print()} onDownload={() => downloadCsv(cfg, groups)} loading={families.isLoading} />
        </Box>
        <Box sx={{ overflowX: 'auto', overflowY: { lg: 'auto' }, height: { lg: '100%' }, pb: 2, borderRadius: 1 }}>
          {families.error && <Alert severity="error" sx={{ mb: 2 }}>{families.error.message}</Alert>}
          <Box sx={{ width: cfg.orientation === 'landscape' ? '297mm' : '210mm', minHeight: '200mm', mx: 'auto', bgcolor: '#fff', color: '#111', boxShadow: 3, borderRadius: 1, p: '12mm' }}>
            <Sheet cfg={cfg} groups={previewGroups} parish={settings.data} />
            <PreviewNote total={total} />
          </Box>
        </Box>
      </Box>
      {/* Only this copy is printed: the app itself is hidden while printing. */}
      {printing && <PrintPortal orientation={cfg.orientation}><Sheet cfg={cfg} groups={groups} parish={settings.data} /></PrintPortal>}
    </>
  )
}

function PrintPortal({ orientation, children }: { orientation: Config['orientation']; children: React.ReactNode }) {
  return createPortal(
    <>
      <style>{`
        .family-list-print { display: none; }
        @media print {
          @page { size: A4 ${orientation}; margin: 12mm; }
          #root { display: none !important; }
          .family-list-print { display: block !important; color: #111; background: #fff; }
          html, body { background: #fff !important; }
        }
      `}</style>
      <div className="family-list-print">{children}</div>
    </>,
    document.body,
  )
}

// ----------------------------------------------------------------------------- the printed sheet

function Sheet({ cfg, groups, parish }: { cfg: Config; groups: { key: string; heading: string | null; rows: FamilyRow[] }[]; parish?: Settings }) {
  const totalWeight = cfg.columns.reduce((s, c) => s + c.weight, 0) || 1
  const cell: CSSProperties = { border: '1px solid #555', padding: '1mm 1.6mm', fontSize: `${cfg.fontSize}pt`, verticalAlign: 'middle' }
  const date = fmtDateOf(new Date())

  const header = (
    <div style={{ textAlign: 'center', marginBottom: '4mm' }}>
      {cfg.showParish && parish?.parishName && (
        <div style={{ fontSize: `${cfg.fontSize + 3}pt`, fontWeight: 700 }}>{parish.churchName || parish.parishName}{parish.place ? `, ${parish.place}` : ''}</div>
      )}
      <div style={{ fontSize: `${cfg.fontSize + 2}pt`, fontWeight: 700, marginTop: '1mm' }}>{cfg.title}</div>
      {(cfg.note || cfg.showDate) && (
        <div style={{ fontSize: `${cfg.fontSize - 1}pt`, color: '#444', marginTop: '0.5mm' }}>
          {[cfg.note, cfg.showDate ? date : null].filter(Boolean).join('  ·  ')}
        </div>
      )}
    </div>
  )

  if (groups.every((g) => g.rows.length === 0))
    return <>{header}<p style={{ textAlign: 'center', color: '#666' }}>{cfg.noWards ? 'No ward chosen — choose one or more wards on the left.' : 'No families match the chosen wards and status.'}</p></>

  return (
    <div style={{ fontFamily: '"Plus Jakarta Sans Variable", "Segoe UI", "Nirmala UI", Arial, sans-serif' }}>
      {groups.map((g, gi) => (
        <section key={g.key} style={{ breakBefore: gi > 0 && cfg.groupByWard && cfg.pageBreakPerWard ? 'page' : 'auto', marginTop: gi > 0 && !(cfg.groupByWard && cfg.pageBreakPerWard) ? '7mm' : 0 }}>
          {(gi === 0 || (cfg.groupByWard && cfg.pageBreakPerWard)) && header}
          {g.heading && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', margin: '0 0 2mm' }}>
              <span style={{ fontSize: `${cfg.fontSize + 2}pt`, fontWeight: 700 }}>{g.heading}</span>
              <span style={{ fontSize: `${cfg.fontSize - 1}pt`, color: '#444' }}>{g.rows.length} {g.rows.length === 1 ? 'family' : 'families'}</span>
            </div>
          )}
          <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
            <colgroup>{cfg.columns.map((c) => <col key={c.id} style={{ width: `${(c.weight / totalWeight) * 100}%` }} />)}</colgroup>
            <thead>
              <tr>{cfg.columns.map((c) => <th key={c.id} style={{ ...cell, background: '#ececec', fontWeight: 700, textAlign: 'left' }}>{c.label}</th>)}</tr>
            </thead>
            <tbody>
              {g.rows.map((f, i) => (
                <tr key={f.id} style={{ height: `${ROW_MM[cfg.rowHeight]}mm`, breakInside: 'avoid' }}>
                  {cfg.columns.map((c) => (
                    <td key={c.id} style={{ ...cell, fontFamily: c.source === 'nameMalayalam' ? '"Nirmala UI", "Noto Sans Malayalam", sans-serif' : undefined, textAlign: c.source === 'sl' || c.source === 'members' ? 'center' : 'left' }}>
                      {c.source === 'blank' ? '' : SOURCES[c.source].value(f, i)}
                    </td>
                  ))}
                </tr>
              ))}
              {cfg.totalRow && (
                <tr style={{ height: `${ROW_MM[cfg.rowHeight]}mm`, breakInside: 'avoid' }}>
                  {cfg.columns.map((c, ci) => (
                    <td key={c.id} style={{ ...cell, fontWeight: 700, background: '#f6f6f6' }}>{ci === firstTextColumn(cfg) ? 'Total' : ''}</td>
                  ))}
                </tr>
              )}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  )
}

/** The "Total" label goes in the first column that is not a blank (writing) column. */
function firstTextColumn(cfg: Config) {
  const i = cfg.columns.findIndex((c) => c.source !== 'blank' && c.source !== 'sl')
  return i >= 0 ? i : 0
}

// ----------------------------------------------------------------------------- options panel

function Options({ cfg, set, setCfg, wards, count, onPrint, onDownload, loading }: {
  cfg: Config
  set: <K extends keyof Config>(k: K, v: Config[K]) => void
  setCfg: React.Dispatch<React.SetStateAction<Config>>
  wards: WardRow[]
  count?: number
  onPrint: () => void
  onDownload: () => void
  loading: boolean
}) {
  const [newBlank, setNewBlank] = useState('Amount')
  const unused = (Object.keys(SOURCES) as SourceKey[]).filter((k) => !cfg.columns.some((c) => c.source === k))
  const move = (i: number, d: -1 | 1) => setCfg((c) => {
    const cols = [...c.columns]; const j = i + d
    if (j < 0 || j >= cols.length) return c
    ;[cols[i], cols[j]] = [cols[j], cols[i]]
    return { ...c, columns: cols }
  })
  const update = (id: string, patch: Partial<Column>) => setCfg((c) => ({ ...c, columns: c.columns.map((x) => (x.id === id ? { ...x, ...patch } : x)) }))
  const remove = (id: string) => setCfg((c) => ({ ...c, columns: c.columns.filter((x) => x.id !== id) }))

  return (
    <Card sx={{ p: 2.5, position: { lg: 'sticky' }, top: { lg: 96 } }}>
      <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
        <Button variant="contained" startIcon={<Printer size={18} />} onClick={onPrint} disabled={loading || !count || cfg.columns.length === 0} sx={{ flex: 1, minWidth: 0 }}>Print</Button>
        <Button variant="outlined" startIcon={<Download size={18} />} onClick={onDownload} disabled={loading || !count || cfg.columns.length === 0} sx={{ flex: 1, minWidth: 0 }}>Download</Button>
      </Stack>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
        {loading ? 'Loading families…' : `${count ?? 0} families`} · Download opens in Excel (CSV).
      </Typography>

      <Section title="Heading">
        <TextField label="Title" value={cfg.title} onChange={(e) => set('title', e.target.value)} />
        <TextField label="Note under the title (optional)" value={cfg.note} onChange={(e) => set('note', e.target.value)} placeholder="e.g. Christmas collection 2026" />
        <Stack direction="row">
          <FormControlLabel control={<Checkbox checked={cfg.showParish} onChange={(e) => set('showParish', e.target.checked)} />} label="Parish name" />
          <FormControlLabel control={<Checkbox checked={cfg.showDate} onChange={(e) => set('showDate', e.target.checked)} />} label="Date" />
        </Stack>
      </Section>

      <Section title="Which families">
        {(() => {
          // all wards = nothing stored (also takes in families without a ward); "Unselect all" = none
          const allIds = wards.map((w) => w.id)
          const all = !cfg.noWards && cfg.wardIds.length === 0
          const chosen = all ? allIds : cfg.noWards ? [] : cfg.wardIds
          const choose = (list: string[]) => setCfg((c) => list.length === 0 ? { ...c, wardIds: [], noWards: true }
            : list.length === allIds.length ? { ...c, wardIds: [], noWards: false } : { ...c, wardIds: list, noWards: false })
          return (
            <>
              <TextField select label="Wards" value={chosen}
                slotProps={{ select: { multiple: true, renderValue: () => all ? 'All wards' : chosen.length === 0 ? 'No ward chosen' : `${chosen.length} of ${allIds.length} wards` } }}
                onChange={(e) => choose(typeof e.target.value === 'string' ? e.target.value.split(',') : (e.target.value as unknown as string[]))}>
                {wards.map((w) => (
                  <MenuItem key={w.id} value={w.id}><Checkbox size="small" checked={chosen.includes(w.id)} sx={{ p: 0.5, mr: 1 }} />{w.wardNo}. {w.name}</MenuItem>
                ))}
              </TextField>
              <Stack direction="row" spacing={1}>
                <Button size="small" variant="outlined" onClick={() => choose(allIds)} disabled={all}>Select all</Button>
                <Button size="small" variant="outlined" onClick={() => choose([])} disabled={chosen.length === 0}>Unselect all</Button>
              </Stack>
              {cfg.noWards && <Typography variant="caption" color="warning.main">No ward chosen — choose one or more wards to list their families.</Typography>}
            </>
          )
        })()}
        {/* current families only (ticked by default); untick to choose transferred or all families */}
        <FormControlLabel control={<Checkbox checked={cfg.status === 'Active'} onChange={(e) => set('status', e.target.checked ? 'Active' : 'all')} />}
          label="Current families only" />
        {cfg.status !== 'Active' && (
          <TextField select label="Families" value={cfg.status} onChange={(e) => set('status', e.target.value as Config['status'])}>
            <MenuItem value="TempTransferred">Temporarily transferred</MenuItem>
            <MenuItem value="TransferredOut">Transferred out</MenuItem>
            <MenuItem value="all">All families</MenuItem>
          </TextField>
        )}
        <FormControlLabel control={<Switch checked={cfg.groupByWard} onChange={(e) => set('groupByWard', e.target.checked)} />} label="Group by ward (ward name as heading)" />
        {cfg.groupByWard && <FormControlLabel control={<Switch checked={cfg.pageBreakPerWard} onChange={(e) => set('pageBreakPerWard', e.target.checked)} />} label="Each ward on a new page" />}
      </Section>

      <Section title="Columns" action={<Tooltip title="Reset all options"><IconButton size="small" onClick={() => setCfg({ ...DEFAULTS, columns: DEFAULTS.columns.map((c) => ({ ...c, id: uid() })) })}><RotateCcw size={16} /></IconButton></Tooltip>}>
        <Typography variant="caption" color="text.secondary">Rename a heading by typing in it. Arrows change the order. XS–XXL sets the column width on paper.</Typography>
        {cfg.columns.map((c, i) => (
          <Box key={c.id} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column' }}>
              <IconButton size="small" sx={{ p: 0.25 }} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={14} /></IconButton>
              <IconButton size="small" sx={{ p: 0.25 }} disabled={i === cfg.columns.length - 1} onClick={() => move(i, 1)}><ArrowDown size={14} /></IconButton>
            </Box>
            <TextField value={c.label} onChange={(e) => update(c.id, { label: e.target.value })}
              slotProps={{ input: { endAdornment: c.source === 'blank' ? <Chip size="small" label="blank" sx={{ height: 18, fontSize: 10 }} /> : undefined } }} />
            <TextField select value={WIDTHS.some(([w]) => w === c.weight) ? c.weight : 2.5} onChange={(e) => update(c.id, { weight: Number(e.target.value) })} sx={{ width: 78, flexShrink: 0 }} slotProps={{ select: { title: 'Column width' } }}>
              {WIDTHS.map(([w, l]) => <MenuItem key={w} value={w}>{l}</MenuItem>)}
            </TextField>
            <IconButton size="small" onClick={() => remove(c.id)}><X size={16} /></IconButton>
          </Box>
        ))}
        {cfg.columns.length === 0 && <Alert severity="warning">Add at least one column.</Alert>}
        {unused.length > 0 && (
          <TextField select label="Add a column" value="" onChange={(e) => setCfg((x) => ({ ...x, columns: [...x.columns, col(e.target.value as SourceKey)] }))}>
            {unused.map((k) => <MenuItem key={k} value={k}>{SOURCES[k].label}</MenuItem>)}
          </TextField>
        )}
        <Stack direction="row" spacing={1}>
          <TextField label="Blank column heading" value={newBlank} onChange={(e) => setNewBlank(e.target.value)} placeholder="e.g. Amount, Signature" />
          <Button variant="outlined" startIcon={<Plus size={16} />} sx={{ flexShrink: 0 }}
            onClick={() => setCfg((x) => ({ ...x, columns: [...x.columns, { id: uid(), source: 'blank', label: newBlank.trim() || 'Notes', weight: 2.5 }] }))}>
            Add
          </Button>
        </Stack>
        <FormControlLabel control={<Checkbox checked={cfg.totalRow} onChange={(e) => set('totalRow', e.target.checked)} />} label="Empty “Total” row at the end of each list" />
      </Section>

      <Section title="Page">
        <Stack direction="row" spacing={1}>
          <TextField select label="Orientation" value={cfg.orientation} onChange={(e) => set('orientation', e.target.value as Config['orientation'])}>
            <MenuItem value="portrait">Portrait</MenuItem><MenuItem value="landscape">Landscape</MenuItem>
          </TextField>
          <TextField select label="Row height" value={cfg.rowHeight} onChange={(e) => set('rowHeight', e.target.value as Config['rowHeight'])}>
            <MenuItem value="compact">Compact</MenuItem><MenuItem value="normal">Normal</MenuItem><MenuItem value="writing">Room to write</MenuItem>
          </TextField>
          <TextField select label="Text" value={cfg.fontSize} onChange={(e) => set('fontSize', Number(e.target.value))} sx={{ width: 110, flexShrink: 0 }}>
            {[8, 9, 10, 11, 12].map((n) => <MenuItem key={n} value={n}>{n} pt</MenuItem>)}
          </TextField>
        </Stack>
      </Section>
    </Card>
  )
}

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Box sx={{ mb: 2.5 }}>
      <Divider sx={{ mb: 1.5 }} />
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
        <Typography variant="overline" color="text.secondary">{title}</Typography>{action}
      </Box>
      <Stack spacing={1.5}>{children}</Stack>
    </Box>
  )
}

// ----------------------------------------------------------------------------- download

function downloadCsv(cfg: Config, groups: { heading: string | null; rows: FamilyRow[] }[]) {
  // When grouped by ward without a Ward column, add one so the file still says which ward each family is in.
  const addWard = cfg.groupByWard && !cfg.columns.some((c) => c.source === 'ward')
  const headings = [...(addWard ? ['Ward'] : []), ...cfg.columns.map((c) => c.label)]
  const esc = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)
  const lines = [headings.map(esc).join(',')]
  for (const g of groups)
    g.rows.forEach((f, i) => lines.push([
      ...(addWard ? [wardLabel(f)] : []),
      ...cfg.columns.map((c) => (c.source === 'blank' ? '' : SOURCES[c.source].value(f, i))),
    ].map(esc).join(',')))
  // UTF-8 with BOM so Excel shows Malayalam correctly.
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `${(cfg.title || 'family-list').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'family-list'}-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

