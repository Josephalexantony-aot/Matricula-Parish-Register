import { useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { Link as RouterLink } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Alert, Box, Button, Card, CardContent, Checkbox, FormControlLabel, Stack, TextField, Typography } from '@mui/material'
import { ArrowLeft, Printer } from 'lucide-react'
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
/** Groups of columns that can be switched on or off; families and members are always printed. */
const GROUPS: { key: string; label: string; cols: { key: Num; head: string }[] }[] = [
  { key: 'gender', label: 'Men and women', cols: [{ key: 'men', head: 'Men' }, { key: 'women', head: 'Women' }] },
  { key: 'ages', label: 'Age groups', cols: [{ key: 'children', head: 'Children (<13)' }, { key: 'youth', head: 'Youth (13-17)' }, { key: 'adults', head: 'Adults (18-59)' }, { key: 'seniors', head: 'Seniors (60+)' }] },
  { key: 'ration', label: 'Ration card (APL / BPL)', cols: [{ key: 'apl', head: 'APL' }, { key: 'bpl', head: 'BPL' }] },
  { key: 'head', label: 'Families without a head', cols: [{ key: 'withoutHead', head: 'No head' }] },
]

/** A printable list of the parish's wards with their figures: families, members, men and women, age groups, ration card, families without a head, with totals. */
export default function WardListPrint() {
  const printing = usePrinting()
  const settings = useQuery({ queryKey: ['settings'], queryFn: () => api.get<Settings>('/settings') })
  const q = useQuery({ queryKey: ['wards-summary'], queryFn: () => api.get<WardsSummary>('/wards/summary') })
  const [title, setTitle] = useState('Ward list')
  const [shown, setShown] = useState<Record<string, boolean>>({ gender: true, ages: true, ration: true, head: true })
  const [noWardRow, setNoWardRow] = useState(true)

  if (q.isLoading) return <Loading />
  const data = q.data
  const rows = data ? [...data.wards, ...(noWardRow && data.noWard ? [data.noWard] : [])] : []
  const cols: { key: Num; head: string }[] = [
    { key: 'families', head: 'Families' }, { key: 'members', head: 'Members' },
    ...GROUPS.filter((g) => shown[g.key]).flatMap((g) => g.cols),
  ]
  const sheet = <Sheet title={title} rows={rows} cols={cols} parish={settings.data} />

  return (
    <>
      <Button component={RouterLink} to="/m/wards" startIcon={<ArrowLeft size={17} />} sx={{ mb: 1, ml: -0.5 }}>Back to Wards</Button>
      <PageHeader title="Print ward list" subtitle="Every ward with its families and members, and the details you choose — with totals." />
      {q.error && <Alert severity="error" sx={{ mb: 2 }}>{q.error.message}</Alert>}
      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', lg: '340px 1fr' }, alignItems: 'start' }}>
        <Card>
          <CardContent>
            <Stack spacing={1.5}>
              <TextField label="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
              <Typography variant="overline" color="text.secondary">Details to print</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: -1 }}>Ward, families and members are always printed.</Typography>
              {GROUPS.map((g) => (
                <FormControlLabel key={g.key} label={g.label}
                  control={<Checkbox checked={!!shown[g.key]} onChange={(e) => setShown((x) => ({ ...x, [g.key]: e.target.checked }))} />} />
              ))}
              {data?.noWard && (
                <FormControlLabel label="Families without a ward" control={<Checkbox checked={noWardRow} onChange={(e) => setNoWardRow(e.target.checked)} />} />
              )}
              <Button variant="contained" startIcon={<Printer size={17} />} onClick={() => window.print()} disabled={!data}>Print</Button>
            </Stack>
          </CardContent>
        </Card>
        <Box sx={{ overflowX: 'auto', pb: 2 }}>
          <Box sx={{ width: '297mm', mx: 'auto', bgcolor: '#fff', color: '#111', boxShadow: 3, borderRadius: 1, p: '12mm' }}>{sheet}</Box>
        </Box>
      </Box>
      {printing && createPortal(
        <>
          <style>{`
            .ward-list-print { display: none; }
            @media print {
              @page { size: A4 landscape; margin: 12mm; }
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

function Sheet({ title, rows, cols, parish }: { title: string; rows: WardSummaryRow[]; cols: { key: Num; head: string }[]; parish?: Settings }) {
  const cell: CSSProperties = { border: '1px solid #555', padding: '1.2mm 1.8mm', fontSize: '10pt' }
  const num: CSSProperties = { ...cell, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }
  const total = (k: Num) => rows.reduce((s, r) => s + (r[k] ?? 0), 0)
  return (
    <div>
      <div style={{ textAlign: 'center', marginBottom: '4mm' }}>
        {(parish?.churchName || parish?.parishName) && (
          <div style={{ fontSize: '13pt', fontWeight: 700 }}>{parish.churchName || parish.parishName}{parish.place ? `, ${parish.place}` : ''}</div>
        )}
        <div style={{ fontSize: '12pt', fontWeight: 700, marginTop: '1mm' }}>{title}</div>
        <div style={{ fontSize: '9pt', color: '#444', marginTop: '0.5mm' }}>{fmtDateOf(new Date())} · current families and members</div>
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ background: '#eef1f6' }}>
            <th style={{ ...cell, width: '9mm' }}>No.</th>
            <th style={{ ...cell, textAlign: 'left' }}>Ward</th>
            {cols.map((c) => <th key={c.key} style={{ ...cell, textAlign: 'right' }}>{c.head}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id ?? 'none'} style={{ breakInside: 'avoid' }}>
              <td style={{ ...cell, textAlign: 'center' }}>{r.wardNo ?? '—'}</td>
              <td style={cell}>{r.name}</td>
              {cols.map((c) => <td key={c.key} style={num}>{r[c.key]}</td>)}
            </tr>
          ))}
          <tr style={{ fontWeight: 700, background: '#f4f6fa' }}>
            <td style={cell} />
            <td style={cell}>Total</td>
            {cols.map((c) => <td key={c.key} style={num}>{total(c.key)}</td>)}
          </tr>
        </tbody>
      </table>
    </div>
  )
}
