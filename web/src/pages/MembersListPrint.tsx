import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Link as RouterLink, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Alert, Box, Button, Card, CardContent, Checkbox, FormControlLabel, MenuItem, Stack, TextField, Typography } from '@mui/material'
import { ArrowLeft, Printer } from 'lucide-react'
import { api, qs, type Settings } from '../api'
import { ErrorBox, Loading } from '../components/common'
import { fmtDate, fmtDateOf, statusLabel } from '../format'
import { useModule } from '../meta'
import { PreviewNote, previewOf, usePrinting } from '../components/printing'

interface Row {
  id: string; name: string; baptismalName: string | null; gender: string | null; status: string; dateOfBirth: string | null; bloodGroup: string | null
  education: string | null; occupation: string | null; familyName: string | null; houseNo: string | null; wardNo: number | null
  relation: string | null; phone: string; email: string | null; age: number | null
}
interface Ward { id: string; wardNo: number; name: string }

/** Details that can be printed (No. and name always are); the choice is remembered on this computer. */
const COLS = [
  { key: 'family', label: 'Family', on: true }, { key: 'ward', label: 'Ward', on: true }, { key: 'relation', label: 'Relation to head', on: false },
  { key: 'gender', label: 'Gender', on: false }, { key: 'age', label: 'Age', on: true }, { key: 'dob', label: 'Date of birth', on: false },
  { key: 'blood', label: 'Blood group', on: false }, { key: 'phone', label: 'Phone', on: true }, { key: 'email', label: 'E-mail', on: false },
  { key: 'education', label: 'Education', on: false }, { key: 'occupation', label: 'Occupation', on: false },
]
const STORAGE = 'cdms.membersPrintColumns'
// the Members list's own filters, carried over as they are
const CARRIED = ['q', 'education', 'isMarried', 'isFamilyHead', 'needsAttention', 'familyId'] as const

/** The member list, printed: with the Members page's filters, plus wards, blood group, gender and status; the details to print are chosen. */
export default function MembersListPrint() {
  const printing = usePrinting()
  const [sp] = useSearchParams()
  const { module } = useModule('parishioners')
  const bloodGroups = module?.fields.find((f) => f.key === 'bloodGroup')?.options ?? []
  const [blood, setBlood] = useState(sp.get('bloodGroup') ?? '')
  const [gender, setGender] = useState(sp.get('gender') ?? '')
  const [status, setStatus] = useState(sp.get('status') ?? 'Active')
  const [wardIds, setWardIds] = useState<string[] | null>(null)   // null = all wards
  const carried = Object.fromEntries(CARRIED.map((k) => [k, sp.get(k)]).filter(([, v]) => v)) as Record<string, string>
  const wards = useQuery({ queryKey: ['wards-all'], queryFn: () => api.get<Ward[]>('/wards') })
  const settings = useQuery({ queryKey: ['settings'], queryFn: () => api.get<Settings>('/settings') })
  const none = wardIds !== null && wardIds.length === 0
  const list = useQuery({
    queryKey: ['report-members', blood, gender, status, wardIds, carried],
    queryFn: () => api.get<Row[]>(`/reports/members${qs({ ...carried, bloodGroup: blood, gender, status, wardIds: (wardIds ?? []).join(','), noWard: wardIds === null })}`),
    enabled: !none,
  })
  const [cols, setCols] = useState<Record<string, boolean>>(() => {
    try { return { ...Object.fromEntries(COLS.map((c) => [c.key, c.on])), ...JSON.parse(localStorage.getItem(STORAGE) ?? '{}') } }
    catch { return Object.fromEntries(COLS.map((c) => [c.key, c.on])) }
  })
  const toggle = (k: string, on: boolean) => setCols((x) => { const n = { ...x, [k]: on }; try { localStorage.setItem(STORAGE, JSON.stringify(n)) } catch { /* private mode */ } return n })

  if (wards.isLoading) return <Loading />
  if (list.error) return <ErrorBox error={list.error} />
  const rows = none ? [] : list.data ?? []
  const allIds = (wards.data ?? []).map((w) => w.id)
  const picked = wardIds ?? allIds
  const c = (k: string) => !!cols[k]
  const p = settings.data
  const describe = [
    wardIds === null ? 'all wards' : `ward${picked.length === 1 ? '' : 's'} ${(wards.data ?? []).filter((w) => picked.includes(w.id)).map((w) => w.wardNo).join(', ')}`,
    blood && `blood group ${blood}`, gender && (gender === 'M' ? 'men' : 'women'), status === 'all' ? 'all members' : status !== 'Active' ? (statusLabel[status] ?? status) : 'current members',
    carried.q && `search "${carried.q}"`, carried.needsAttention === 'true' && 'needs attention (UOR)', carried.isMarried === 'true' && 'married',
    carried.isFamilyHead === 'true' && 'heads of family', carried.education && carried.education,
  ].filter(Boolean).join(' · ')
  const cell = { border: '1px solid #555', padding: '1.3mm 1.8mm', fontSize: '9.5pt', verticalAlign: 'top' as const }

  const sheetOf = (list: typeof rows) => (
    <div>
      <div style={{ textAlign: 'center', marginBottom: '4mm' }}>
        {(p?.churchName || p?.parishName) && <div style={{ fontSize: '13pt', fontWeight: 700 }}>{p.churchName || p.parishName}{p.place ? `, ${p.place}` : ''}</div>}
        <div style={{ fontSize: '12pt', fontWeight: 700, marginTop: '1mm' }}>Members</div>
        <div style={{ fontSize: '9pt', color: '#444', marginTop: '0.5mm' }}>{rows.length.toLocaleString()} {rows.length === 1 ? 'member' : 'members'} · {describe} · {fmtDateOf(new Date())}</div>
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ background: '#eef1f6' }}>
            <th style={{ ...cell, width: '10mm' }}>No.</th>
            <th style={{ ...cell, textAlign: 'left' }}>Name</th>
            {c('family') && <th style={{ ...cell, textAlign: 'left' }}>Family</th>}
            {c('ward') && <th style={{ ...cell, width: '12mm' }}>Ward</th>}
            {c('relation') && <th style={{ ...cell, textAlign: 'left' }}>Relation</th>}
            {c('gender') && <th style={{ ...cell, width: '16mm' }}>Gender</th>}
            {c('age') && <th style={{ ...cell, width: '11mm' }}>Age</th>}
            {c('dob') && <th style={{ ...cell, width: '24mm' }}>Date of birth</th>}
            {c('blood') && <th style={{ ...cell, width: '14mm' }}>Blood</th>}
            {c('phone') && <th style={{ ...cell, textAlign: 'left' }}>Phone</th>}
            {c('email') && <th style={{ ...cell, textAlign: 'left' }}>E-mail</th>}
            {c('education') && <th style={{ ...cell, textAlign: 'left' }}>Education</th>}
            {c('occupation') && <th style={{ ...cell, textAlign: 'left' }}>Occupation</th>}
          </tr>
        </thead>
        <tbody>
          {list.map((r, n) => (
            <tr key={r.id} style={{ breakInside: 'avoid' }}>
              <td style={{ ...cell, textAlign: 'center' }}>{n + 1}</td>
              <td style={{ ...cell, fontWeight: 600 }}>{r.name}{r.baptismalName && r.baptismalName !== r.name ? ` (${r.baptismalName})` : ''}{r.status === 'Deceased' ? ' †' : ''}</td>
              {c('family') && <td style={cell}>{r.familyName ?? ''}</td>}
              {c('ward') && <td style={{ ...cell, textAlign: 'center' }}>{r.wardNo ?? ''}</td>}
              {c('relation') && <td style={cell}>{r.relation ?? ''}</td>}
              {c('gender') && <td style={{ ...cell, textAlign: 'center' }}>{r.gender === 'M' ? 'Male' : r.gender === 'F' ? 'Female' : ''}</td>}
              {c('age') && <td style={{ ...cell, textAlign: 'center' }}>{r.age ?? ''}</td>}
              {c('dob') && <td style={{ ...cell, textAlign: 'center' }}>{r.dateOfBirth ? fmtDate(r.dateOfBirth) : ''}</td>}
              {c('blood') && <td style={{ ...cell, textAlign: 'center' }}>{r.bloodGroup ?? ''}</td>}
              {c('phone') && <td style={cell}>{r.phone}</td>}
              {c('email') && <td style={cell}>{r.email ?? ''}</td>}
              {c('education') && <td style={cell}>{r.education ?? ''}</td>}
              {c('occupation') && <td style={cell}>{r.occupation ?? ''}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )

  return (
    <>
      <Stack direction="row" spacing={1} sx={{ mb: 2, alignItems: 'center' }}>
        <Button component={RouterLink} to={`/parishioners?${sp.toString()}`} startIcon={<ArrowLeft size={17} />}>Back to Members</Button>
        <Box sx={{ flex: 1 }} />
        <Button variant="contained" startIcon={<Printer size={17} />} onClick={() => window.print()} disabled={rows.length === 0}>Print</Button>
      </Stack>
      <Typography variant="h5" sx={{ fontWeight: 800, mb: 0.5 }}>Print the member list</Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>{list.isFetching ? 'Loading…' : `${rows.length.toLocaleString()} to print`} · {describe}</Typography>
      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', lg: '320px 1fr' }, alignItems: 'start' }}>
        <Card>
          <CardContent>
            <Stack spacing={1.5}>
              <Typography variant="overline" color="text.secondary">Which members</Typography>
              <TextField select label="Wards" value={picked} sx={{ mt: '0 !important' }}
                slotProps={{ select: { multiple: true, renderValue: () => (wardIds === null ? 'All wards' : picked.length === 0 ? 'No ward chosen' : `${picked.length} of ${allIds.length} wards`) } }}
                onChange={(e) => { const v = e.target.value as unknown as string[]; setWardIds(v.length === allIds.length ? null : v) }}>
                {(wards.data ?? []).map((w) => (
                  <MenuItem key={w.id} value={w.id}><Checkbox size="small" checked={picked.includes(w.id)} sx={{ p: 0.5, mr: 1 }} />{w.wardNo}. {w.name}</MenuItem>
                ))}
              </TextField>
              <Stack direction="row" spacing={1}>
                <Button size="small" variant="outlined" onClick={() => setWardIds(null)} disabled={wardIds === null}>Select all</Button>
                <Button size="small" variant="outlined" onClick={() => setWardIds([])} disabled={none}>Unselect all</Button>
              </Stack>
              <TextField select label="Blood group" value={blood} onChange={(e) => setBlood(e.target.value)}>
                <MenuItem value="">Any</MenuItem>
                {bloodGroups.map((g) => <MenuItem key={g} value={g}>{g}</MenuItem>)}
              </TextField>
              <TextField select label="Gender" value={gender} onChange={(e) => setGender(e.target.value)}>
                <MenuItem value="">Men and women</MenuItem>
                <MenuItem value="M">Men</MenuItem>
                <MenuItem value="F">Women</MenuItem>
              </TextField>
              <TextField select label="Members" value={status} onChange={(e) => setStatus(e.target.value)}>
                <MenuItem value="Active">Current members</MenuItem>
                <MenuItem value="Deceased">Deceased</MenuItem>
                <MenuItem value="all">All members</MenuItem>
              </TextField>
              {Object.keys(carried).length > 0 && (
                <Typography variant="caption" color="text.secondary">Also filtered as on the Members page ({Object.keys(carried).length === 1 ? 'one filter' : `${Object.keys(carried).length} filters`}).</Typography>
              )}
              <Typography variant="overline" color="text.secondary">Details to print</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: '-8px !important' }}>No. and name are always printed.</Typography>
              {COLS.map((col) => (
                <FormControlLabel key={col.key} label={col.label} sx={{ my: '-5px !important' }}
                  control={<Checkbox size="small" checked={c(col.key)} onChange={(e) => toggle(col.key, e.target.checked)} />} />
              ))}
            </Stack>
          </CardContent>
        </Card>
        <Box sx={{ overflowX: 'auto', pb: 2 }}>
          {list.isLoading ? <Loading />
            : rows.length === 0
              ? <Alert severity="info">{none ? 'No ward chosen. Choose one or more wards.' : 'No members for this choice.'}</Alert>
              : <Box sx={{ width: '297mm', mx: 'auto', bgcolor: '#fff', color: '#111', boxShadow: 3, borderRadius: 1, p: '12mm' }}>{sheetOf(previewOf(rows))}<PreviewNote total={rows.length} /></Box>}
        </Box>
      </Box>
      {printing && rows.length > 0 && createPortal(
        <>
          <style>{`
            .members-print { display: none; }
            @media print {
              @page { size: A4 landscape; margin: 12mm; }
              #root { display: none !important; }
              .members-print { display: block !important; color: #111; background: #fff; }
              html, body { background: #fff !important; }
            }
          `}</style>
          <div className="members-print">{sheetOf(rows)}</div>
        </>,
        document.body,
      )}
    </>
  )
}
