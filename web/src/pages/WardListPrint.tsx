import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link as RouterLink } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Alert, Box, Button, Card, Checkbox, Chip, Divider, FormControlLabel, IconButton, MenuItem, Stack, TextField, Tooltip, Typography,
} from '@mui/material'
import { ArrowDown, ArrowLeft, ArrowUp, Download, Plus, Printer, RotateCcw, X } from 'lucide-react'
import { api, type Settings } from '../api'
import { Loading, PageHeader } from '../components/common'
import { fmtDateOf } from '../format'
import { usePrinting } from '../components/printing'

export interface WardSummaryRow {
  id: string | null; wardNo: number | null; name: string
  families: number; members: number; men: number; women: number
  children: number; youth: number; adults: number; seniors: number
  apl: number; bpl: number; withoutHead: number
}
export interface WardsSummary { wards: WardSummaryRow[]; noWard: WardSummaryRow | null; totals: { families: number; members: number } }

type Num = Exclude<keyof WardSummaryRow, 'id' | 'wardNo' | 'name'>
interface Source { label: string; weight: number; num?: Num; text?: (r: WardSummaryRow, i: number) => string }

/** Columns that come from the ward's figures; "blank" columns are empty, for writing in by hand (e.g. Amount). */
const SOURCES = {
  sl: { label: 'Sl. No.', weight: 1, text: (_r: WardSummaryRow, i: number) => String(i + 1) },
  wardNo: { label: 'Ward No.', weight: 1.5, text: (r: WardSummaryRow) => (r.wardNo != null ? String(r.wardNo) : '—') },
  name: { label: 'Ward', weight: 4, text: (r: WardSummaryRow) => r.name },
  families: { label: 'Families', weight: 1.5, num: 'families' },
  members: { label: 'Members', weight: 1.5, num: 'members' },
  men: { label: 'Men', weight: 1.5, num: 'men' },
  women: { label: 'Women', weight: 1.5, num: 'women' },
  children: { label: 'Children (<13)', weight: 2, num: 'children' },
  youth: { label: 'Youth (13-17)', weight: 2, num: 'youth' },
  adults: { label: 'Adults (18-59)', weight: 2, num: 'adults' },
  seniors: { label: 'Seniors (60+)', weight: 2, num: 'seniors' },
  apl: { label: 'APL', weight: 1.5, num: 'apl' },
  bpl: { label: 'BPL', weight: 1.5, num: 'bpl' },
  withoutHead: { label: 'No head', weight: 1.5, num: 'withoutHead' },
} satisfies Record<string, Source>
type SourceKey = keyof typeof SOURCES
const src = (k: SourceKey): Source => SOURCES[k]
const cellValue = (k: SourceKey, r: WardSummaryRow, i: number) => {
  const s = src(k)
  return s.num ? String(r[s.num] ?? 0) : s.text!(r, i)
}

interface Column { id: string; source: SourceKey | 'blank'; label: string; weight: number }
interface Config {
  title: string; note: string; showParish: boolean; showDate: boolean
  noWardRow: boolean; totalRow: boolean
  orientation: 'portrait' | 'landscape'; rowHeight: 'compact' | 'normal' | 'writing'; fontSize: number
  columns: Column[]
}

const uid = () => Math.random().toString(36).slice(2, 9)
const col = (source: SourceKey): Column => ({ id: uid(), source, label: SOURCES[source].label, weight: SOURCES[source].weight })
const DEFAULTS: Config = {
  title: 'Ward list', note: '', showParish: true, showDate: true, noWardRow: true, totalRow: true,
  orientation: 'landscape', rowHeight: 'normal', fontSize: 10,
  columns: [col('wardNo'), col('name'), col('families'), col('members'), col('men'), col('women'), col('children'), col('youth'), col('adults'), col('seniors'), col('apl'), col('bpl'), col('withoutHead')],
}
const STORAGE = 'cdms.wardList.v1'
const WIDTHS: [number, string][] = [[1, 'XS'], [1.5, 'S'], [2, 'S+'], [2.5, 'M'], [3, 'M+'], [4, 'L'], [5, 'XL'], [6, 'XXL']]
const ROW_MM: Record<Config['rowHeight'], number> = { compact: 6, normal: 8, writing: 11 }

function loadConfig(): Config {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE) ?? 'null') as Partial<Config> | null
    const cols = (saved?.columns ?? []).filter((c) => c.source === 'blank' || c.source in SOURCES)
    return saved ? { ...DEFAULTS, ...saved, columns: cols.length ? cols : DEFAULTS.columns } : DEFAULTS
  } catch { return DEFAULTS }
}

/**
 * A printable list of the parish's wards, with the columns chosen like the family list: the ward's figures (families,
 * members, men and women, age groups, APL/BPL, families without a head), blank columns to write in (e.g. Amount), totals.
 */
export default function WardListPrint() {
  const printing = usePrinting()
  const settings = useQuery({ queryKey: ['settings'], queryFn: () => api.get<Settings>('/settings') })
  const q = useQuery({ queryKey: ['wards-summary'], queryFn: () => api.get<WardsSummary>('/wards/summary') })
  const [cfg, setCfg] = useState<Config>(loadConfig)
  useEffect(() => { try { localStorage.setItem(STORAGE, JSON.stringify(cfg)) } catch { /* private mode */ } }, [cfg])
  const set = <K extends keyof Config>(k: K, v: Config[K]) => setCfg((c) => ({ ...c, [k]: v }))

  if (q.isLoading) return <Loading />
  const data = q.data
  const rows = data ? [...data.wards, ...(cfg.noWardRow && data.noWard ? [data.noWard] : [])] : []
  const sheet = <Sheet cfg={cfg} rows={rows} parish={settings.data} />

  return (
    <>
      <Button component={RouterLink} to="/m/wards" startIcon={<ArrowLeft size={17} />} sx={{ mb: 1, ml: -0.5 }}>Back to Wards</Button>
      <PageHeader title="Print ward list" subtitle="Choose the columns, add blank columns for writing in (e.g. amount collected), then print or download." />
      {q.error && <Alert severity="error" sx={{ mb: 2 }}>{q.error.message}</Alert>}
      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', lg: '380px 1fr' }, alignItems: 'start',
        height: { lg: 'calc(100vh - 230px)' }, minHeight: { lg: 420 } }}>
        <Box sx={{ height: { lg: '100%' }, overflowY: { lg: 'auto' }, pr: { lg: 0.5 } }}>
          <Options cfg={cfg} set={set} setCfg={setCfg} hasNoWard={!!data?.noWard} count={rows.length}
            onPrint={() => window.print()} onDownload={() => downloadCsv(cfg, rows)} />
        </Box>
        <Box sx={{ overflowX: 'auto', overflowY: { lg: 'auto' }, height: { lg: '100%' }, pb: 2 }}>
          <Box sx={{ width: cfg.orientation === 'landscape' ? '297mm' : '210mm', mx: 'auto', bgcolor: '#fff', color: '#111', boxShadow: 3, borderRadius: 1, p: '12mm' }}>{sheet}</Box>
        </Box>
      </Box>
      {printing && createPortal(
        <>
          <style>{`
            .ward-list-print { display: none; }
            @media print {
              @page { size: A4 ${cfg.orientation}; margin: 12mm; }
              #root { display: none !important; }
              .ward-list-print { display: block !important; color: #111; background: #fff; }
              html, body { background: #fff !important; }
            }
          `}</style>
          <div className="ward-list-print">{sheet}</div>
        </>,
        document.body,
      )}
    </>
  )
}

function Options({ cfg, set, setCfg, hasNoWard, count, onPrint, onDownload }: {
  cfg: Config
  set: <K extends keyof Config>(k: K, v: Config[K]) => void
  setCfg: React.Dispatch<React.SetStateAction<Config>>
  hasNoWard: boolean; count: number
  onPrint: () => void; onDownload: () => void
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
  const none = count === 0 || cfg.columns.length === 0

  return (
    <Card sx={{ p: 2.5 }}>
      <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
        <Button variant="contained" startIcon={<Printer size={18} />} onClick={onPrint} disabled={none} sx={{ flex: 1, minWidth: 0 }}>Print</Button>
        <Button variant="outlined" startIcon={<Download size={18} />} onClick={onDownload} disabled={none} sx={{ flex: 1, minWidth: 0 }}>Download</Button>
      </Stack>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>{count} wards · Download opens in Excel (CSV).</Typography>

      <Section title="Heading">
        <TextField label="Title" value={cfg.title} onChange={(e) => set('title', e.target.value)} />
        <TextField label="Note under the title (optional)" value={cfg.note} onChange={(e) => set('note', e.target.value)} placeholder="e.g. Christmas collection 2026" />
        <Stack direction="row">
          <FormControlLabel control={<Checkbox checked={cfg.showParish} onChange={(e) => set('showParish', e.target.checked)} />} label="Parish name" />
          <FormControlLabel control={<Checkbox checked={cfg.showDate} onChange={(e) => set('showDate', e.target.checked)} />} label="Date" />
        </Stack>
      </Section>

      <Section title="Which wards">
        <Typography variant="caption" color="text.secondary">Every ward, with its current families and members.</Typography>
        {hasNoWard && <FormControlLabel control={<Checkbox checked={cfg.noWardRow} onChange={(e) => set('noWardRow', e.target.checked)} />} label="Families without a ward (as a last row)" />}
      </Section>

      <Section title="Columns" action={<Tooltip title="Reset all options"><IconButton size="small" onClick={() => setCfg({ ...DEFAULTS, columns: DEFAULTS.columns.map((c) => ({ ...c, id: uid() })) })}><RotateCcw size={16} /></IconButton></Tooltip>}>
        <Typography variant="caption" color="text.secondary">Rename a heading by typing in it. Arrows change the order. XS–XXL sets the column width on paper. × leaves a column out.</Typography>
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
        <FormControlLabel control={<Checkbox checked={cfg.totalRow} onChange={(e) => set('totalRow', e.target.checked)} />} label="“Total” row at the end (figures added up; blank columns left empty)" />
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

function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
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

const alignOf = (c: Column): CSSProperties['textAlign'] => {
  if (c.source === 'blank') return 'left'
  if (src(c.source).num) return 'right'
  return c.source === 'sl' || c.source === 'wardNo' ? 'center' : 'left'
}

function Sheet({ cfg, rows, parish }: { cfg: Config; rows: WardSummaryRow[]; parish?: Settings }) {
  const totalWeight = cfg.columns.reduce((s, c) => s + c.weight, 0) || 1
  const cell: CSSProperties = { border: '1px solid #555', padding: '1mm 1.6mm', fontSize: `${cfg.fontSize}pt`, verticalAlign: 'middle', fontVariantNumeric: 'tabular-nums' }
  const total = (n: Num) => rows.reduce((s, r) => s + (r[n] ?? 0), 0)
  // "Total" goes in the ward-name column (or the first column without figures)
  const labelAt = Math.max(0, cfg.columns.findIndex((c) => c.source === 'name' || c.source === 'blank' || !src(c.source).num))
  return (
    <div style={{ fontFamily: '"Plus Jakarta Sans Variable", "Segoe UI", Arial, sans-serif' }}>
      <div style={{ textAlign: 'center', marginBottom: '4mm' }}>
        {cfg.showParish && (parish?.churchName || parish?.parishName) && (
          <div style={{ fontSize: `${cfg.fontSize + 3}pt`, fontWeight: 700 }}>{parish.churchName || parish.parishName}{parish.place ? `, ${parish.place}` : ''}</div>
        )}
        <div style={{ fontSize: `${cfg.fontSize + 2}pt`, fontWeight: 700, marginTop: '1mm' }}>{cfg.title}</div>
        {(cfg.note || cfg.showDate) && (
          <div style={{ fontSize: `${cfg.fontSize - 1}pt`, color: '#444', marginTop: '0.5mm' }}>
            {[cfg.note, cfg.showDate ? `${fmtDateOf(new Date())} · current families and members` : null].filter(Boolean).join('  ·  ')}
          </div>
        )}
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
        <colgroup>{cfg.columns.map((c) => <col key={c.id} style={{ width: `${(c.weight / totalWeight) * 100}%` }} />)}</colgroup>
        <thead>
          <tr>{cfg.columns.map((c) => <th key={c.id} style={{ ...cell, background: '#ececec', fontWeight: 700, textAlign: alignOf(c) }}>{c.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id ?? 'none'} style={{ height: `${ROW_MM[cfg.rowHeight]}mm`, breakInside: 'avoid' }}>
              {cfg.columns.map((c) => <td key={c.id} style={{ ...cell, textAlign: alignOf(c) }}>{c.source === 'blank' ? '' : cellValue(c.source, r, i)}</td>)}
            </tr>
          ))}
          {cfg.totalRow && (
            <tr style={{ height: `${ROW_MM[cfg.rowHeight]}mm`, fontWeight: 700, background: '#f4f6fa', breakInside: 'avoid' }}>
              {cfg.columns.map((c, ci) => {
                const n = c.source !== 'blank' ? src(c.source).num : undefined
                return <td key={c.id} style={{ ...cell, textAlign: alignOf(c) }}>{n ? total(n) : ci === labelAt ? 'Total' : ''}</td>
              })}
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

function downloadCsv(cfg: Config, rows: WardSummaryRow[]) {
  const esc = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)
  const lines = [cfg.columns.map((c) => esc(c.label)).join(',')]
  rows.forEach((r, i) => lines.push(cfg.columns.map((c) => esc(c.source === 'blank' ? '' : cellValue(c.source, r, i))).join(',')))
  if (cfg.totalRow) lines.push(cfg.columns.map((c, ci) => {
    const n = c.source !== 'blank' ? src(c.source).num : undefined
    return n ? String(rows.reduce((s, r) => s + (r[n] ?? 0), 0)) : ci === 0 ? 'Total' : ''
  }).join(','))
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `${(cfg.title || 'Ward list').replace(/[\\/:*?"<>|]+/g, ' ')}.csv`
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
