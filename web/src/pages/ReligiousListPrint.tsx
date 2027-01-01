import { useMemo, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { Link as RouterLink } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Box, Button, Card, CardContent, Checkbox, FormControlLabel, MenuItem, Stack, TextField, Typography } from '@mui/material'
import { ArrowLeft, Printer } from 'lucide-react'
import { api, type Paged, type Settings } from '../api'
import { Loading, PageHeader } from '../components/common'
import { fmtDate, fmtDateOf } from '../format'
import type { RecordData } from '../meta'
import { PreviewNote, previewOf, usePrinting } from '../components/printing'

/** The columns that can be switched on or off (No. and Name are always printed). */
const COLS: { key: string; head: string; value: (r: RecordData) => string }[] = [
  { key: 'category', head: 'Category', value: (r) => String(r.category ?? '') },
  { key: 'congregation', head: 'Congregation / diocese', value: (r) => String(r.congregation ?? '') },
  { key: 'family', head: 'Family (member)', value: (r) => String(r.parishionerIdTitle ?? '') },
  { key: 'ordination', head: 'Ordination', value: (r) => fmtDate(r.ordinationDate as string | null) },
  { key: 'profession', head: 'Profession', value: (r) => fmtDate(r.professionDate as string | null) },
  { key: 'feast', head: 'Feast', value: (r) => (r.feastDay || r.feastMonth ? [r.feastDay, r.feastMonth].filter(Boolean).join(' ') : '') },
  { key: 'phone', head: 'Phone', value: (r) => String(r.phone ?? '') },
  { key: 'address', head: 'Present address', value: (r) => String(r.presentAddress ?? '') },
]
const STORAGE = 'cdms.religiousPrintColumns'

/** A printable list of the parish's religious members: name, category, congregation, family, ordination / profession, feast, phone, address. */
export default function ReligiousListPrint() {
  const printing = usePrinting()
  const settings = useQuery({ queryKey: ['settings'], queryFn: () => api.get<Settings>('/settings') })
  const q = useQuery({ queryKey: ['m', 'religiousMembers', 'print'], queryFn: () => api.get<Paged<RecordData>>('/m/religiousMembers?pageSize=100000&sort=name') })
  const [title, setTitle] = useState('Religious members')
  const [category, setCategory] = useState('')
  const [order, setOrder] = useState<'name' | 'category'>('category')
  // which columns to print (remembered on this computer)
  const [cols, setCols] = useState<Record<string, boolean>>(() => {
    try { return { ...Object.fromEntries(COLS.map((c) => [c.key, true])), ...JSON.parse(localStorage.getItem(STORAGE) ?? '{}') } }
    catch { return Object.fromEntries(COLS.map((c) => [c.key, true])) }
  })
  const toggle = (k: string, on: boolean) => setCols((x) => { const n = { ...x, [k]: on }; try { localStorage.setItem(STORAGE, JSON.stringify(n)) } catch { /* private mode */ } return n })
  const shown = COLS.filter((c) => cols[c.key])
  const all = q.data?.items ?? []
  const categories = useMemo(() => [...new Set(all.map((r) => String(r.category ?? '')).filter(Boolean))].sort(), [all])
  const rows = useMemo(() => {
    const list = all.filter((r) => !category || r.category === category)
    return [...list].sort((a, b) => order === 'category'
      ? String(a.category ?? '').localeCompare(String(b.category ?? '')) || String(a.name).localeCompare(String(b.name))
      : String(a.name).localeCompare(String(b.name)))
  }, [all, category, order])
  if (q.isLoading) return <Loading />

  const cell: CSSProperties = { border: '1px solid #555', padding: '1.2mm 1.8mm', fontSize: '9.5pt', verticalAlign: 'top' }
  const p = settings.data
  const sheetOf = (list: typeof rows) => (
    <div>
      <div style={{ textAlign: 'center', marginBottom: '4mm' }}>
        {(p?.churchName || p?.parishName) && <div style={{ fontSize: '13pt', fontWeight: 700 }}>{p.churchName || p.parishName}{p.place ? `, ${p.place}` : ''}</div>}
        <div style={{ fontSize: '12pt', fontWeight: 700, marginTop: '1mm' }}>{title}</div>
        <div style={{ fontSize: '9pt', color: '#444', marginTop: '0.5mm' }}>{category ? `${category} · ` : ''}{rows.length} · {fmtDateOf(new Date())}</div>
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ background: '#eef1f6' }}>
            {['No.', 'Name', ...shown.map((c) => c.head)].map((h) => (
              <th key={h} style={{ ...cell, textAlign: 'left' }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {list.map((r, n) => (
            <tr key={r.id} style={{ breakInside: 'avoid' }}>
              <td style={{ ...cell, textAlign: 'center' }}>{n + 1}</td>
              <td style={{ ...cell, fontWeight: 600 }}>{String(r.name ?? '')}</td>
              {shown.map((c) => <td key={c.key} style={{ ...cell, whiteSpace: c.key === 'address' ? 'pre-line' : undefined }}>{c.value(r)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )

  return (
    <>
      <Button component={RouterLink} to="/m/religiousMembers" startIcon={<ArrowLeft size={17} />} sx={{ mb: 1, ml: -0.5 }}>Back to Religious members</Button>
      <PageHeader title="Print religious members" subtitle="Priests, sisters and brothers from the parish, with their congregation, family, dates, feast and contact." />
      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', lg: '320px 1fr' }, alignItems: 'start' }}>
        <Card>
          <CardContent>
            <Stack spacing={1.5}>
              <TextField label="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
              <TextField select label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
                <MenuItem value="">All</MenuItem>
                {categories.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
              </TextField>
              <TextField select label="Order" value={order} onChange={(e) => setOrder(e.target.value as 'name' | 'category')}>
                <MenuItem value="category">By category, then name</MenuItem>
                <MenuItem value="name">By name</MenuItem>
              </TextField>
              <Typography variant="overline" color="text.secondary">Details to print</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: -1 }}>No. and name are always printed.</Typography>
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 1 }}>
                {COLS.map((c) => (
                  <FormControlLabel key={c.key} label={c.head} sx={{ mr: 0 }}
                    control={<Checkbox size="small" checked={!!cols[c.key]} onChange={(e) => toggle(c.key, e.target.checked)} />} />
                ))}
              </Box>
              <Stack direction="row" spacing={1}>
                <Button size="small" onClick={() => COLS.forEach((c) => toggle(c.key, true))}>Select all</Button>
                <Button size="small" onClick={() => COLS.forEach((c) => toggle(c.key, false))}>Unselect all</Button>
              </Stack>
              <Typography variant="body2" color="text.secondary">{rows.length} to print</Typography>
              <Button variant="contained" startIcon={<Printer size={17} />} onClick={() => window.print()} disabled={rows.length === 0}>Print</Button>
            </Stack>
          </CardContent>
        </Card>
        <Box sx={{ overflowX: 'auto', pb: 2 }}>
          <Box sx={{ width: '297mm', mx: 'auto', bgcolor: '#fff', color: '#111', boxShadow: 3, borderRadius: 1, p: '12mm' }}>{sheetOf(previewOf(rows))}<PreviewNote total={rows.length} /></Box>
        </Box>
      </Box>
      {printing && createPortal(
        <>
          <style>{`
            .religious-print { display: none; }
            @media print {
              @page { size: A4 landscape; margin: 12mm; }
              #root { display: none !important; }
              .religious-print { display: block !important; color: #111; background: #fff; }
              html, body { background: #fff !important; }
            }
          `}</style>
          <div className="religious-print">{sheetOf(rows)}</div>
        </>,
        document.body,
      )}
    </>
  )
}
