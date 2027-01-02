import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Link as RouterLink, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Alert, Box, Button, Card, CardContent, Checkbox, FormControlLabel, MenuItem, Stack, TextField, Typography } from '@mui/material'
import { ArrowLeft, Printer } from 'lucide-react'
import { api, qs, type Settings } from '../api'
import { ErrorBox, Loading } from '../components/common'
import { fmtDateOf } from '../format'
import { PreviewNote, previewOf, usePrinting } from '../components/printing'

interface Row { id: string; name: string; familyName: string | null; wardNo: number | null; age: number | null; status: string; reason: string }
interface Result { kind: { key: string; title: string; why: string }; total: number; items: Row[] }
interface Ward { id: string; wardNo: number; name: string }

/** Columns that can be left out (No. and Name always print); remembered on this computer. */
const COLS = [{ key: 'house', label: 'House name' }, { key: 'ward', label: 'Ward' }, { key: 'age', label: 'Age' }, { key: 'why', label: 'Why' }, { key: 'blank', label: 'Missing date (blank)' }]
const STORAGE = 'cdms.missingDatesPrintColumns'
const NO_WARD = 0   // "families without a ward" in the ward choice

/**
 * One section of Missing dates, printed as a list to complete by hand: every member it is missing for (with the search,
 * if any), their house name, ward and age, why they are listed, and a blank column for the missing date.
 */
export default function MissingDatesPrint() {
  const printing = usePrinting()
  const [sp] = useSearchParams()
  const kind = sp.get('kind') ?? 'dob'
  const q = sp.get('q') ?? ''
  const settings = useQuery({ queryKey: ['settings'], queryFn: () => api.get<Settings>('/settings') })
  const list = useQuery({
    queryKey: ['attention', 'dates', 'print', kind, q],
    queryFn: () => api.get<Result>(`/attention/dates/${kind}${qs({ q, pageSize: 100000 })}`),
    staleTime: 0,
  })
  const wards = useQuery({ queryKey: ['wards-all'], queryFn: () => api.get<Ward[]>('/wards') })
  // wards to print: null = all (also members without a ward)
  const [chosen, setChosen] = useState<number[] | null>(null)
  const [cols, setCols] = useState<Record<string, boolean>>(() => {
    try { return { ...Object.fromEntries(COLS.map((c) => [c.key, true])), ...JSON.parse(localStorage.getItem(STORAGE) ?? '{}') } }
    catch { return Object.fromEntries(COLS.map((c) => [c.key, true])) }
  })
  const toggle = (k: string, on: boolean) => setCols((x) => { const n = { ...x, [k]: on }; try { localStorage.setItem(STORAGE, JSON.stringify(n)) } catch { /* private mode */ } return n })
  if (list.isLoading || wards.isLoading) return <Loading />
  if (list.error || !list.data) return <ErrorBox error={list.error} />
  const allWardNos = [...(wards.data ?? []).map((w) => w.wardNo), NO_WARD]
  const picked = chosen ?? allWardNos
  const rows = list.data.items.filter((r) => picked.includes(r.wardNo ?? NO_WARD))
  const d = { ...list.data, items: rows, total: rows.length }
  const c = (k: string) => !!cols[k]
  const p = settings.data
  const missing = d.kind.title.replace(/ missing$/i, '')
  const cell = { border: '1px solid #555', padding: '1.4mm 2mm', fontSize: '10pt', verticalAlign: 'top' as const }

  const sheetOf = (list: typeof d.items) => (
    <div>
      <div style={{ textAlign: 'center', marginBottom: '4mm' }}>
        {(p?.churchName || p?.parishName) && <div style={{ fontSize: '13pt', fontWeight: 700 }}>{p.churchName || p.parishName}{p.place ? `, ${p.place}` : ''}</div>}
        <div style={{ fontSize: '12pt', fontWeight: 700, marginTop: '1mm' }}>{d.kind.title}</div>
        <div style={{ fontSize: '9pt', color: '#444', marginTop: '0.5mm' }}>
          {d.total.toLocaleString()} {d.total === 1 ? 'member' : 'members'}{chosen && chosen.length < allWardNos.length ? ` · ward${picked.length === 1 ? '' : 's'} ${picked.filter((n) => n !== NO_WARD).join(', ')}${picked.includes(NO_WARD) ? ' and without a ward' : ''}` : ''}{q ? ` · search "${q}"` : ''} · {fmtDateOf(new Date())}
        </div>
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ background: '#eef1f6' }}>
            <th style={{ ...cell, width: '10mm' }}>No.</th>
            <th style={{ ...cell, textAlign: 'left' }}>Name</th>
            {c('house') && <th style={{ ...cell, textAlign: 'left' }}>House name</th>}
            {c('ward') && <th style={{ ...cell, width: '12mm' }}>Ward</th>}
            {c('age') && <th style={{ ...cell, width: '11mm' }}>Age</th>}
            {c('why') && <th style={{ ...cell, textAlign: 'left' }}>Why</th>}
            {c('blank') && <th style={{ ...cell, width: '38mm', textAlign: 'left' }}>{missing}</th>}
          </tr>
        </thead>
        <tbody>
          {list.map((r, n) => (
            <tr key={r.id} style={{ breakInside: 'avoid' }}>
              <td style={{ ...cell, textAlign: 'center' }}>{n + 1}</td>
              <td style={{ ...cell, fontWeight: 600 }}>{r.name}{r.status === 'Deceased' ? ' (deceased)' : ''}</td>
              {c('house') && <td style={cell}>{r.familyName ?? ''}</td>}
              {c('ward') && <td style={{ ...cell, textAlign: 'center' }}>{r.wardNo ?? ''}</td>}
              {c('age') && <td style={{ ...cell, textAlign: 'center' }}>{r.age ?? ''}</td>}
              {c('why') && <td style={{ ...cell, color: '#333' }}>{r.reason}</td>}
              {c('blank') && <td style={cell} />}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )

  return (
    <>
      <Stack direction="row" spacing={1} sx={{ mb: 2, alignItems: 'center' }}>
        <Button component={RouterLink} to={`/attention/dates?kind=${kind}`} startIcon={<ArrowLeft size={17} />}>Back to Missing dates</Button>
        <Box sx={{ flex: 1 }} />
        <Button variant="contained" startIcon={<Printer size={17} />} onClick={() => window.print()} disabled={d.total === 0}>Print</Button>
      </Stack>
      <Typography variant="h5" sx={{ fontWeight: 800, mb: 0.5 }}>{d.kind.title}</Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>{d.total.toLocaleString()} to print · {d.kind.why}</Typography>
      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', lg: '320px 1fr' }, alignItems: 'start' }}>
        {/* what to print */}
        <Card>
          <CardContent>
            <Stack spacing={1.5}>
              <Typography variant="overline" color="text.secondary">Wards</Typography>
              <TextField select label="Wards" value={picked} sx={{ mt: '0 !important' }}
                slotProps={{ select: { multiple: true, renderValue: () => !chosen || chosen.length === allWardNos.length ? 'All wards' : picked.length === 0 ? 'No ward chosen' : `${picked.length} chosen` } }}
                onChange={(e) => { const v = (e.target.value as unknown as number[]).map(Number); setChosen(v.length === allWardNos.length ? null : v) }}>
                {(wards.data ?? []).map((w) => (
                  <MenuItem key={w.id} value={w.wardNo}><Checkbox size="small" checked={picked.includes(w.wardNo)} sx={{ p: 0.5, mr: 1 }} />{w.wardNo}. {w.name}</MenuItem>
                ))}
                <MenuItem value={NO_WARD}><Checkbox size="small" checked={picked.includes(NO_WARD)} sx={{ p: 0.5, mr: 1 }} />Without a ward</MenuItem>
              </TextField>
              <Stack direction="row" spacing={1}>
                <Button size="small" variant="outlined" onClick={() => setChosen(null)} disabled={!chosen}>Select all</Button>
                <Button size="small" variant="outlined" onClick={() => setChosen([])} disabled={picked.length === 0}>Unselect all</Button>
              </Stack>
              <Typography variant="overline" color="text.secondary">Details to print</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: '-8px !important' }}>No. and name are always printed.</Typography>
              {COLS.map((col) => (
                <FormControlLabel key={col.key} label={col.label} sx={{ my: '-4px !important' }}
                  control={<Checkbox size="small" checked={c(col.key)} onChange={(e) => toggle(col.key, e.target.checked)} />} />
              ))}
            </Stack>
          </CardContent>
        </Card>
        <Box sx={{ overflowX: 'auto', pb: 2 }}>
          {d.total === 0
            ? <Alert severity={picked.length === 0 ? 'info' : 'success'}>{picked.length === 0 ? 'No ward chosen — choose one or more wards.' : 'Nothing missing here.'}</Alert>
            : <Box sx={{ width: '210mm', mx: 'auto', bgcolor: '#fff', color: '#111', boxShadow: 3, borderRadius: 1, p: '12mm' }}>{sheetOf(previewOf(d.items))}<PreviewNote total={d.items.length} /></Box>}
        </Box>
      </Box>
      {d.total > 0 && (
        <>
          {printing && createPortal(
            <>
              <style>{`
                .missing-dates-print { display: none; }
                @media print {
                  @page { size: A4 portrait; margin: 12mm; }
                  #root { display: none !important; }
                  .missing-dates-print { display: block !important; color: #111; background: #fff; }
                  html, body { background: #fff !important; }
                }
              `}</style>
              <div className="missing-dates-print">{sheetOf(d.items)}</div>
            </>,
            document.body,
          )}
        </>
      )}
    </>
  )
}
