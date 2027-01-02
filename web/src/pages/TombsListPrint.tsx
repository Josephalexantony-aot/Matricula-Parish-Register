import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Link as RouterLink } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Alert, Box, Button, Card, CardContent, Checkbox, FormControlLabel, MenuItem, Stack, TextField, Typography } from '@mui/material'
import { ArrowLeft, Printer } from 'lucide-react'
import { api, type Settings } from '../api'
import { PreviewNote, previewOf, usePrinting } from '../components/printing'
import { ErrorBox, Loading } from '../components/common'
import { fmtDate, fmtDateOf } from '../format'

interface Tomb { id: string; tombNo: string | null; familyName: string | null; registrationDate: string | null; orderNo: string | null; membersToBeBuried: string | null; remarks: string | null }
type Order = 'tomb' | 'family' | 'date'

/** Columns that can be left out (No., tomb No. and family always print); remembered on this computer. */
const COLS = [{ key: 'date', label: 'Registration date' }, { key: 'order', label: 'Order No.' }, { key: 'members', label: 'Members to be buried' }, { key: 'remarks', label: 'Remarks' }]
const STORAGE = 'cdms.tombsPrintColumns'
const num = (s: string | null) => { const n = parseInt(s ?? '', 10); return Number.isNaN(n) ? Number.MAX_SAFE_INTEGER : n }

/** The Family Tomb Register as a printed list: tomb No., family, date, order No., members to be buried, remarks. */
export default function TombsListPrint() {
  const printing = usePrinting()
  const settings = useQuery({ queryKey: ['settings'], queryFn: () => api.get<Settings>('/settings') })
  const list = useQuery({ queryKey: ['m', 'tombs', 'print'], queryFn: () => api.get<{ items: Tomb[] }>('/m/tombs?pageSize=100000') })
  const [order, setOrder] = useState<Order>('tomb')
  const [cols, setCols] = useState<Record<string, boolean>>(() => {
    try { return { ...Object.fromEntries(COLS.map((c) => [c.key, true])), ...JSON.parse(localStorage.getItem(STORAGE) ?? '{}') } }
    catch { return Object.fromEntries(COLS.map((c) => [c.key, true])) }
  })
  const toggle = (k: string, on: boolean) => setCols((x) => { const n = { ...x, [k]: on }; try { localStorage.setItem(STORAGE, JSON.stringify(n)) } catch { /* private mode */ } return n })
  if (list.isLoading) return <Loading />
  if (list.error || !list.data) return <ErrorBox error={list.error} />
  const rows = [...list.data.items].sort((a, b) =>
    order === 'family' ? (a.familyName ?? '').localeCompare(b.familyName ?? '')
      : order === 'date' ? (a.registrationDate ?? '9999').localeCompare(b.registrationDate ?? '9999')
        : num(a.tombNo) - num(b.tombNo) || (a.tombNo ?? '').localeCompare(b.tombNo ?? ''))
  const c = (k: string) => !!cols[k]
  const p = settings.data
  const cell = { border: '1px solid #555', padding: '1.5mm 2mm', fontSize: '10pt', verticalAlign: 'top' as const }

  const sheetOf = (list: typeof rows) => (
    <div>
      <div style={{ textAlign: 'center', marginBottom: '4mm' }}>
        {(p?.churchName || p?.parishName) && <div style={{ fontSize: '13pt', fontWeight: 700 }}>{p.churchName || p.parishName}{p.place ? `, ${p.place}` : ''}</div>}
        <div style={{ fontSize: '12pt', fontWeight: 700, marginTop: '1mm' }}>Family Tomb Register</div>
        <div style={{ fontSize: '9pt', color: '#444', marginTop: '0.5mm' }}>{rows.length.toLocaleString()} {rows.length === 1 ? 'tomb' : 'tombs'} · {fmtDateOf(new Date())}</div>
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ background: '#eef1f6' }}>
            <th style={{ ...cell, width: '10mm' }}>No.</th>
            <th style={{ ...cell, width: '18mm' }}>Tomb No.</th>
            <th style={{ ...cell, textAlign: 'left' }}>Family</th>
            {c('date') && <th style={{ ...cell, width: '26mm' }}>Registered</th>}
            {c('order') && <th style={{ ...cell, width: '22mm' }}>Order No.</th>}
            {c('members') && <th style={{ ...cell, textAlign: 'left' }}>Members to be buried</th>}
            {c('remarks') && <th style={{ ...cell, textAlign: 'left' }}>Remarks</th>}
          </tr>
        </thead>
        <tbody>
          {list.map((r, n) => (
            <tr key={r.id} style={{ breakInside: 'avoid' }}>
              <td style={{ ...cell, textAlign: 'center' }}>{n + 1}</td>
              <td style={{ ...cell, textAlign: 'center', fontWeight: 600 }}>{r.tombNo ?? ''}</td>
              <td style={{ ...cell, fontWeight: 600 }}>{r.familyName ?? ''}</td>
              {c('date') && <td style={{ ...cell, textAlign: 'center' }}>{r.registrationDate ? fmtDate(r.registrationDate) : ''}</td>}
              {c('order') && <td style={{ ...cell, textAlign: 'center' }}>{r.orderNo ?? ''}</td>}
              {c('members') && <td style={cell}>{r.membersToBeBuried ?? ''}</td>}
              {c('remarks') && <td style={{ ...cell, whiteSpace: 'pre-line' }}>{r.remarks ?? ''}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )

  return (
    <>
      <Stack direction="row" spacing={1} sx={{ mb: 2, alignItems: 'center' }}>
        <Button component={RouterLink} to="/m/tombs" startIcon={<ArrowLeft size={17} />}>Back to the Family Tomb Register</Button>
        <Box sx={{ flex: 1 }} />
        <Button variant="contained" startIcon={<Printer size={17} />} onClick={() => window.print()} disabled={rows.length === 0}>Print</Button>
      </Stack>
      <Typography variant="h5" sx={{ fontWeight: 800, mb: 2 }}>Print the Family Tomb Register</Typography>
      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', lg: '300px 1fr' }, alignItems: 'start' }}>
        <Card>
          <CardContent>
            <Stack spacing={1.5}>
              <TextField select label="Order" value={order} onChange={(e) => setOrder(e.target.value as Order)}>
                <MenuItem value="tomb">By tomb No.</MenuItem>
                <MenuItem value="family">By family name</MenuItem>
                <MenuItem value="date">By registration date</MenuItem>
              </TextField>
              <Typography variant="overline" color="text.secondary">Details to print</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: '-8px !important' }}>No., tomb No. and family are always printed.</Typography>
              {COLS.map((col) => (
                <FormControlLabel key={col.key} label={col.label} sx={{ my: '-4px !important' }}
                  control={<Checkbox size="small" checked={c(col.key)} onChange={(e) => toggle(col.key, e.target.checked)} />} />
              ))}
            </Stack>
          </CardContent>
        </Card>
        <Box sx={{ overflowX: 'auto', pb: 2 }}>
          {rows.length === 0
            ? <Alert severity="info">No family tombs are registered yet.</Alert>
            : <Box sx={{ width: '297mm', mx: 'auto', bgcolor: '#fff', color: '#111', boxShadow: 3, borderRadius: 1, p: '12mm' }}>{sheetOf(previewOf(rows))}<PreviewNote total={rows.length} /></Box>}
        </Box>
      </Box>
      {printing && rows.length > 0 && createPortal(
        <>
          <style>{`
            .tombs-print { display: none; }
            @media print {
              @page { size: A4 landscape; margin: 12mm; }
              #root { display: none !important; }
              .tombs-print { display: block !important; color: #111; background: #fff; }
              html, body { background: #fff !important; }
            }
          `}</style>
          <div className="tombs-print">{sheetOf(rows)}</div>
        </>,
        document.body,
      )}
    </>
  )
}
