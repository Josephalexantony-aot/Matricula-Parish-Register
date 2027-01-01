import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Link as RouterLink, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Alert, Box, Button, Card, CardContent, Checkbox, FormControlLabel, Stack, Typography } from '@mui/material'
import { ArrowLeft, Printer } from 'lucide-react'
import { api, qs, type Settings } from '../api'
import { PreviewNote, previewOf, usePrinting } from '../components/printing'
import { ErrorBox, Loading } from '../components/common'
import { fmtDate, fmtDateOf } from '../format'

interface Marriage {
  id: string; registrationNo: string | null; dateOfMarriage: string | null; placeOfMarriage: string | null
  groomCivilName: string | null; groomBaptismName: string | null; groomHouseName: string | null
  brideCivilName: string | null; brideBaptismName: string | null; brideHouseName: string | null
}
const COLS = [{ key: 'regno', label: 'Registration No.' }, { key: 'house', label: 'House names' }, { key: 'place', label: 'Place of marriage' }, { key: 'years', label: 'Years married' }]
const STORAGE = 'cdms.marriagePrintColumns'
const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`
const person = (civil: string | null, baptism: string | null) => civil && baptism && civil !== baptism ? `${civil} (${baptism})` : civil || baptism || ''

/** The Marriage Register (or the couples of a jubilee) as a printed list. */
export default function MarriageListPrint() {
  const printing = usePrinting()
  const [sp] = useSearchParams()
  const jubilee = sp.get('jubilee'), jyear = sp.get('jyear')
  const from = sp.get('from'), to = sp.get('to'), q = sp.get('q')
  const settings = useQuery({ queryKey: ['settings'], queryFn: () => api.get<Settings>('/settings') })
  const list = useQuery({
    queryKey: ['m', 'marriages', 'print', from, to, q],
    queryFn: () => api.get<{ items: Marriage[] }>(`/m/marriages${qs({ pageSize: 100000, dateOfMarriageFrom: from, dateOfMarriageTo: to, q, sort: 'dateOfMarriage', desc: false })}`),
  })
  const [cols, setCols] = useState<Record<string, boolean>>(() => {
    try { return { ...Object.fromEntries(COLS.map((c) => [c.key, true])), ...JSON.parse(localStorage.getItem(STORAGE) ?? '{}') } }
    catch { return Object.fromEntries(COLS.map((c) => [c.key, true])) }
  })
  const toggle = (k: string, on: boolean) => setCols((x) => { const n = { ...x, [k]: on }; try { localStorage.setItem(STORAGE, JSON.stringify(n)) } catch { /* private mode */ } return n })
  if (list.isLoading) return <Loading />
  if (list.error || !list.data) return <ErrorBox error={list.error} />
  const rows = list.data.items
  const c = (k: string) => !!cols[k]
  const p = settings.data
  const atYear = Number(jyear) || new Date().getFullYear()
  const title = jubilee ? `${ordinal(Number(jubilee))} wedding jubilee — ${atYear}` : 'Marriage Register'
  const range = !jubilee && (from || to) ? ` · married ${from ? fmtDate(from) : '…'} – ${to ? fmtDate(to) : '…'}` : ''
  const cell = { border: '1px solid #555', padding: '1.5mm 2mm', fontSize: '10pt', verticalAlign: 'top' as const }

  const sheetOf = (list: typeof rows) => (
    <div>
      <div style={{ textAlign: 'center', marginBottom: '4mm' }}>
        {(p?.churchName || p?.parishName) && <div style={{ fontSize: '13pt', fontWeight: 700 }}>{p.churchName || p.parishName}{p.place ? `, ${p.place}` : ''}</div>}
        <div style={{ fontSize: '12pt', fontWeight: 700, marginTop: '1mm' }}>{title}</div>
        <div style={{ fontSize: '9pt', color: '#444', marginTop: '0.5mm' }}>{rows.length.toLocaleString()} {rows.length === 1 ? 'couple' : 'couples'}{range}{q ? ` · search "${q}"` : ''} · {fmtDateOf(new Date())}</div>
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ background: '#eef1f6' }}>
            <th style={{ ...cell, width: '10mm' }}>No.</th>
            {c('regno') && <th style={{ ...cell, width: '22mm' }}>Reg. No.</th>}
            <th style={{ ...cell, textAlign: 'left' }}>Bridegroom</th>
            <th style={{ ...cell, textAlign: 'left' }}>Bride</th>
            <th style={{ ...cell, width: '26mm' }}>Date of marriage</th>
            {c('years') && <th style={{ ...cell, width: '16mm' }}>Years</th>}
            {c('place') && <th style={{ ...cell, textAlign: 'left' }}>Place</th>}
          </tr>
        </thead>
        <tbody>
          {list.map((r, n) => (
            <tr key={r.id} style={{ breakInside: 'avoid' }}>
              <td style={{ ...cell, textAlign: 'center' }}>{n + 1}</td>
              {c('regno') && <td style={{ ...cell, textAlign: 'center' }}>{r.registrationNo ?? ''}</td>}
              <td style={cell}><b>{person(r.groomCivilName, r.groomBaptismName)}</b>{c('house') && r.groomHouseName ? <><br />{r.groomHouseName}</> : null}</td>
              <td style={cell}><b>{person(r.brideCivilName, r.brideBaptismName)}</b>{c('house') && r.brideHouseName ? <><br />{r.brideHouseName}</> : null}</td>
              <td style={{ ...cell, textAlign: 'center' }}>{r.dateOfMarriage ? fmtDate(r.dateOfMarriage) : ''}</td>
              {c('years') && <td style={{ ...cell, textAlign: 'center' }}>{r.dateOfMarriage ? atYear - Number(r.dateOfMarriage.slice(0, 4)) : ''}</td>}
              {c('place') && <td style={cell}>{r.placeOfMarriage ?? ''}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )

  return (
    <>
      <Stack direction="row" spacing={1} sx={{ mb: 2, alignItems: 'center' }}>
        <Button component={RouterLink} to={`/m/marriages${qs({ jubilee, jyear, dateOfMarriageFrom: from, dateOfMarriageTo: to, q })}`} startIcon={<ArrowLeft size={17} />}>Back to the Marriage Register</Button>
        <Box sx={{ flex: 1 }} />
        <Button variant="contained" startIcon={<Printer size={17} />} onClick={() => window.print()} disabled={rows.length === 0}>Print</Button>
      </Stack>
      <Typography variant="h5" sx={{ fontWeight: 800, mb: 2 }}>Print: {title}</Typography>
      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', lg: '280px 1fr' }, alignItems: 'start' }}>
        <Card>
          <CardContent>
            <Stack spacing={1.25}>
              <Typography variant="overline" color="text.secondary">Details to print</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: '-6px !important' }}>No., the couple and the date are always printed.</Typography>
              {COLS.map((col) => (
                <FormControlLabel key={col.key} label={col.label} sx={{ my: '-4px !important' }}
                  control={<Checkbox size="small" checked={c(col.key)} onChange={(e) => toggle(col.key, e.target.checked)} />} />
              ))}
            </Stack>
          </CardContent>
        </Card>
        <Box sx={{ overflowX: 'auto', pb: 2 }}>
          {rows.length === 0
            ? <Alert severity="info">No marriages for this choice.</Alert>
            : <Box sx={{ width: '297mm', mx: 'auto', bgcolor: '#fff', color: '#111', boxShadow: 3, borderRadius: 1, p: '12mm' }}>{sheetOf(previewOf(rows))}<PreviewNote total={rows.length} /></Box>}
        </Box>
      </Box>
      {printing && rows.length > 0 && createPortal(
        <>
          <style>{`
            .marriage-print { display: none; }
            @media print {
              @page { size: A4 landscape; margin: 12mm; }
              #root { display: none !important; }
              .marriage-print { display: block !important; color: #111; background: #fff; }
              html, body { background: #fff !important; }
            }
          `}</style>
          <div className="marriage-print">{sheetOf(rows)}</div>
        </>,
        document.body,
      )}
    </>
  )
}
