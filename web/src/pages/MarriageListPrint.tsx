import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Link as RouterLink, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Alert, Box, Button, Card, CardContent, Checkbox, Divider, FormControlLabel, IconButton, MenuItem, Stack, TextField, Tooltip, Typography,
} from '@mui/material'
import { ArrowLeft, Plus, Printer, RotateCcw, X } from 'lucide-react'
import { api, qs, type Settings } from '../api'
import { PreviewNote, previewOf, usePrinting } from '../components/printing'
import { ErrorBox, Loading } from '../components/common'
import { fmtDate, fmtDateOf } from '../format'

interface Marriage {
  id: string; registrationNo: string | null; dateOfMarriage: string | null; placeOfMarriage: string | null
  groomCivilName: string | null; groomBaptismName: string | null; groomHouseName: string | null
  brideCivilName: string | null; brideBaptismName: string | null; brideHouseName: string | null
  blessedBy?: string | null; witness1?: string | null; witness2?: string | null
}

/** The optional details (No., the couple and the date always print). */
const DETAILS = [
  { key: 'regno', label: 'Registration No.' },
  { key: 'house', label: 'House names (under the names)' },
  { key: 'years', label: 'Years married' },
  { key: 'place', label: 'Place of marriage' },
  { key: 'phones', label: 'Phone numbers' },
  { key: 'minister', label: 'Minister' },
  { key: 'witnesses', label: 'Witnesses' },
] as const
type DetailKey = typeof DETAILS[number]['key']

interface Config {
  details: Record<DetailKey, boolean>
  title: string            // '' = the usual title
  note: string
  showParish: boolean
  showDate: boolean
  orientation: 'landscape' | 'portrait'
  fontSize: 'S' | 'M' | 'L'
  rowHeight: 'normal' | 'roomy' | 'write'
  blanks: string[]         // extra empty columns to write in (e.g. "Signature", "Gift")
}
const DEFAULTS: Config = {
  details: { regno: false, house: true, years: true, place: true, phones: true, minister: false, witnesses: false },
  title: '', note: '', showParish: true, showDate: true, orientation: 'landscape', fontSize: 'M', rowHeight: 'normal', blanks: [],
}
const STORAGE = 'cdms.marriagePrint.v2'
function loadConfig(): Config {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE) ?? 'null') as Partial<Config> | null
    return saved ? { ...DEFAULTS, ...saved, details: { ...DEFAULTS.details, ...saved.details } } : DEFAULTS
  } catch { return DEFAULTS }
}
const FONT = { S: '9pt', M: '10pt', L: '11.5pt' }
const PAD = { normal: '1.5mm 2mm', roomy: '3mm 2mm', write: '6mm 2mm' }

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
  const phones = useQuery({ queryKey: ['marriage-phones'], queryFn: () => api.get<Record<string, string>>('/reports/marriage-phones') })
  const [cfg, setCfgState] = useState<Config>(loadConfig)
  const setCfg = (next: Config) => { setCfgState(next); try { localStorage.setItem(STORAGE, JSON.stringify(next)) } catch { /* private mode */ } }
  const set = <K extends keyof Config>(k: K, v: Config[K]) => setCfg({ ...cfg, [k]: v })
  const [blank, setBlank] = useState('')
  if (list.isLoading) return <Loading />
  if (list.error || !list.data) return <ErrorBox error={list.error} />
  const rows = list.data.items
  const d = (k: DetailKey) => cfg.details[k]
  const p = settings.data
  const atYear = Number(jyear) || new Date().getFullYear()
  const usual = jubilee ? `${ordinal(Number(jubilee))} wedding jubilee — ${atYear}` : 'Marriage Register'
  const title = cfg.title.trim() || usual
  const range = !jubilee && (from || to) ? ` · married ${from ? fmtDate(from) : '…'} – ${to ? fmtDate(to) : '…'}` : ''
  const cell = { border: '1px solid #555', padding: PAD[cfg.rowHeight], fontSize: FONT[cfg.fontSize], verticalAlign: 'top' as const }
  const nowrap = { whiteSpace: 'nowrap' as const }

  const sheetOf = (list: typeof rows) => (
    <div>
      <div style={{ textAlign: 'center', marginBottom: '4mm' }}>
        {cfg.showParish && (p?.churchName || p?.parishName) && <div style={{ fontSize: '13pt', fontWeight: 700 }}>{p.churchName || p.parishName}{p.place ? `, ${p.place}` : ''}</div>}
        <div style={{ fontSize: '12pt', fontWeight: 700, marginTop: '1mm' }}>{title}</div>
        <div style={{ fontSize: '9pt', color: '#444', marginTop: '0.5mm' }}>
          {rows.length.toLocaleString()} {rows.length === 1 ? 'couple' : 'couples'}{range}{q ? ` · search "${q}"` : ''}{cfg.showDate ? ` · ${fmtDateOf(new Date())}` : ''}
        </div>
        {cfg.note.trim() && <div style={{ fontSize: '9.5pt', marginTop: '1.5mm' }}>{cfg.note}</div>}
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ background: '#eef1f6' }}>
            <th style={{ ...cell, width: '10mm' }}>No.</th>
            {d('regno') && <th style={{ ...cell, width: '22mm' }}>Reg. No.</th>}
            <th style={{ ...cell, textAlign: 'left' }}>Bridegroom</th>
            <th style={{ ...cell, textAlign: 'left' }}>Bride</th>
            {/* wide enough for a DD-MM-YYYY date on one line */}
            <th style={{ ...cell, ...nowrap, width: '32mm' }}>Date of marriage</th>
            {d('years') && <th style={{ ...cell, width: '14mm' }}>Years</th>}
            {d('place') && <th style={{ ...cell, textAlign: 'left' }}>Place</th>}
            {d('phones') && <th style={{ ...cell, textAlign: 'left', width: '32mm' }}>Phone</th>}
            {d('minister') && <th style={{ ...cell, textAlign: 'left' }}>Minister</th>}
            {d('witnesses') && <th style={{ ...cell, textAlign: 'left' }}>Witnesses</th>}
            {cfg.blanks.map((b, i) => <th key={i} style={{ ...cell, minWidth: '25mm' }}>{b}</th>)}
          </tr>
        </thead>
        <tbody>
          {list.map((r, n) => (
            <tr key={r.id} style={{ breakInside: 'avoid' }}>
              <td style={{ ...cell, textAlign: 'center' }}>{n + 1}</td>
              {d('regno') && <td style={{ ...cell, textAlign: 'center' }}>{r.registrationNo ?? ''}</td>}
              <td style={cell}><b>{person(r.groomCivilName, r.groomBaptismName)}</b>{d('house') && r.groomHouseName ? <><br />{r.groomHouseName}</> : null}</td>
              <td style={cell}><b>{person(r.brideCivilName, r.brideBaptismName)}</b>{d('house') && r.brideHouseName ? <><br />{r.brideHouseName}</> : null}</td>
              <td style={{ ...cell, ...nowrap, textAlign: 'center' }}>{r.dateOfMarriage ? fmtDate(r.dateOfMarriage) : ''}</td>
              {d('years') && <td style={{ ...cell, textAlign: 'center' }}>{r.dateOfMarriage ? atYear - Number(r.dateOfMarriage.slice(0, 4)) : ''}</td>}
              {d('place') && <td style={cell}>{r.placeOfMarriage ?? ''}</td>}
              {d('phones') && <td style={cell}>{phones.data?.[r.id] ?? ''}</td>}
              {d('minister') && <td style={cell}>{r.blessedBy ?? ''}</td>}
              {d('witnesses') && <td style={cell}>{[r.witness1, r.witness2].filter(Boolean).join('; ')}</td>}
              {cfg.blanks.map((_, i) => <td key={i} style={cell} />)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )

  const addBlank = () => { const t = blank.trim(); if (t) { set('blanks', [...cfg.blanks, t]); setBlank('') } }
  const section = (t: string) => <Typography variant="overline" color="text.secondary" sx={{ display: 'block' }}>{t}</Typography>

  return (
    <>
      <Stack direction="row" spacing={1} sx={{ mb: 2, alignItems: 'center' }}>
        <Button component={RouterLink} to={`/m/marriages${qs({ jubilee, jyear, dateOfMarriageFrom: from, dateOfMarriageTo: to, q })}`} startIcon={<ArrowLeft size={17} />}>Back to the Marriage Register</Button>
        <Box sx={{ flex: 1 }} />
        <Button variant="contained" startIcon={<Printer size={17} />} onClick={() => window.print()} disabled={rows.length === 0}>Print</Button>
      </Stack>
      <Typography variant="h5" sx={{ fontWeight: 800, mb: 2 }}>Print: {title}</Typography>
      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', lg: '300px 1fr' }, alignItems: 'start' }}>
        <Card>
          <CardContent>
            <Stack spacing={1.5}>
              <Stack direction="row" sx={{ alignItems: 'center' }}>
                <Box sx={{ flex: 1 }}>{section('Details to print')}</Box>
                <Tooltip title="Reset all options"><IconButton size="small" onClick={() => setCfg(DEFAULTS)}><RotateCcw size={16} /></IconButton></Tooltip>
              </Stack>
              <Typography variant="body2" color="text.secondary" sx={{ mt: '-8px !important' }}>No., the couple and the date are always printed.</Typography>
              <Box>
                {DETAILS.map((x) => (
                  <FormControlLabel key={x.key} label={x.label} sx={{ display: 'flex', my: '-3px' }}
                    control={<Checkbox size="small" checked={d(x.key)} onChange={(e) => set('details', { ...cfg.details, [x.key]: e.target.checked })} />} />
                ))}
              </Box>

              <Divider />
              {section('Empty columns to write in')}
              {cfg.blanks.map((b, i) => (
                <Stack key={i} direction="row" sx={{ alignItems: 'center', mt: '-4px !important' }}>
                  <Typography variant="body2" sx={{ flex: 1 }}>{b}</Typography>
                  <IconButton size="small" onClick={() => set('blanks', cfg.blanks.filter((_, j) => j !== i))}><X size={15} /></IconButton>
                </Stack>
              ))}
              <Stack direction="row" spacing={1}>
                <TextField size="small" placeholder="e.g. Signature, Gift" value={blank} onChange={(e) => setBlank(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addBlank() } }} sx={{ flex: 1 }} />
                <Button size="small" variant="outlined" startIcon={<Plus size={15} />} onClick={addBlank} disabled={!blank.trim()}>Add</Button>
              </Stack>

              <Divider />
              {section('Page')}
              <TextField size="small" label="Title" placeholder={usual} value={cfg.title} onChange={(e) => set('title', e.target.value)} />
              <TextField size="small" label="Note under the title" value={cfg.note} onChange={(e) => set('note', e.target.value)} />
              <Stack direction="row" spacing={1}>
                <TextField select size="small" label="Orientation" value={cfg.orientation} onChange={(e) => set('orientation', e.target.value as Config['orientation'])} sx={{ flex: 1 }}>
                  <MenuItem value="landscape">Landscape</MenuItem>
                  <MenuItem value="portrait">Portrait</MenuItem>
                </TextField>
                <TextField select size="small" label="Text size" value={cfg.fontSize} onChange={(e) => set('fontSize', e.target.value as Config['fontSize'])} sx={{ flex: 1 }}>
                  <MenuItem value="S">Small</MenuItem>
                  <MenuItem value="M">Medium</MenuItem>
                  <MenuItem value="L">Large</MenuItem>
                </TextField>
              </Stack>
              <TextField select size="small" label="Row height" value={cfg.rowHeight} onChange={(e) => set('rowHeight', e.target.value as Config['rowHeight'])}>
                <MenuItem value="normal">Normal</MenuItem>
                <MenuItem value="roomy">Roomy</MenuItem>
                <MenuItem value="write">Room to write</MenuItem>
              </TextField>
              <Box>
                <FormControlLabel label="Church name at the top" sx={{ display: 'flex', my: '-3px' }}
                  control={<Checkbox size="small" checked={cfg.showParish} onChange={(e) => set('showParish', e.target.checked)} />} />
                <FormControlLabel label="Date printed" sx={{ display: 'flex', my: '-3px' }}
                  control={<Checkbox size="small" checked={cfg.showDate} onChange={(e) => set('showDate', e.target.checked)} />} />
              </Box>
            </Stack>
          </CardContent>
        </Card>
        <Box sx={{ overflowX: 'auto', pb: 2 }}>
          {rows.length === 0
            ? <Alert severity="info">No marriages for this choice.</Alert>
            : (
              <Box sx={{ width: cfg.orientation === 'landscape' ? '297mm' : '210mm', mx: 'auto', bgcolor: '#fff', color: '#111', boxShadow: 3, borderRadius: 1, p: '12mm' }}>
                {sheetOf(previewOf(rows))}<PreviewNote total={rows.length} />
              </Box>
            )}
        </Box>
      </Box>
      {printing && rows.length > 0 && createPortal(
        <>
          <style>{`
            .marriage-print { display: none; }
            @media print {
              @page { size: A4 ${cfg.orientation}; margin: 12mm; }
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
