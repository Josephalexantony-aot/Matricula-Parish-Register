import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Alert, Box, Button, Card, Checkbox, InputAdornment, MenuItem, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography,
} from '@mui/material'
import { Printer, Search } from 'lucide-react'
import { api, qs, type Settings } from '../api'
import { ErrorBox, Loading, PageHeader } from '../components/common'
import { fmtDateOf } from '../format'
import { usePrinting } from '../components/printing'

interface Row {
  id: string; name: string; baptismalName: string | null; status: string; notes: string | null
  familyId: string | null; familyName: string | null; houseNo: string | null; wardNo: number | null; wardName: string | null; age: number | null
}
interface Ward { id: string; wardNo: number; name: string }
const NO_WARD = 0   // "without a ward" in the ward choice

/**
 * Unauthorized members (UOR): every member marked "Needs attention (UOR)", with the notes that say why. Filter by ward,
 * current or all members, and search; print the list (No., name, family name, remarks).
 */
export default function UorMembers() {
  const printing = usePrinting()
  const nav = useNavigate()
  const [status, setStatus] = useState<'Active' | 'all'>('Active')
  const [q, setQ] = useState('')
  const [chosen, setChosen] = useState<number[] | null>(null)   // wards: null = all
  const list = useQuery({ queryKey: ['uor-members', status], queryFn: () => api.get<Row[]>(`/reports/uor-members${qs({ status })}`) })
  const wards = useQuery({ queryKey: ['wards-all'], queryFn: () => api.get<Ward[]>('/wards') })
  const settings = useQuery({ queryKey: ['settings'], queryFn: () => api.get<Settings>('/settings') })

  const allWardNos = useMemo(() => [...(wards.data ?? []).map((w) => w.wardNo), NO_WARD], [wards.data])
  const picked = chosen ?? allWardNos
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    return (list.data ?? []).filter((r) => picked.includes(r.wardNo ?? NO_WARD)
      && (!t || [r.name, r.baptismalName, r.familyName, r.notes].some((x) => x?.toLowerCase().includes(t))))
  }, [list.data, picked, q])

  if (list.isLoading || wards.isLoading) return <Loading />
  if (list.error) return <ErrorBox error={list.error} />
  const p = settings.data
  const wardNote = chosen && chosen.length < allWardNos.length
    ? `ward${picked.length === 1 ? '' : 's'} ${picked.filter((n) => n !== NO_WARD).join(', ')}${picked.includes(NO_WARD) ? ' and without a ward' : ''}`
    : 'all wards'
  const cell = { border: '1px solid #555', padding: '1.6mm 2mm', fontSize: '10.5pt', verticalAlign: 'top' as const }

  // the printed list: No., name, family name, remarks
  const sheet = (
    <div>
      <div style={{ textAlign: 'center', marginBottom: '4mm' }}>
        {(p?.churchName || p?.parishName) && <div style={{ fontSize: '13pt', fontWeight: 700 }}>{p.churchName || p.parishName}{p.place ? `, ${p.place}` : ''}</div>}
        <div style={{ fontSize: '12pt', fontWeight: 700, marginTop: '1mm' }}>Unauthorized members (UOR)</div>
        <div style={{ fontSize: '9pt', color: '#444', marginTop: '0.5mm' }}>
          {rows.length.toLocaleString()} {rows.length === 1 ? 'member' : 'members'} · {wardNote}{status === 'all' ? ' · including former members' : ''}{q.trim() ? ` · search "${q.trim()}"` : ''} · {fmtDateOf(new Date())}
        </div>
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ background: '#eef1f6' }}>
            <th style={{ ...cell, width: '10mm' }}>No.</th>
            <th style={{ ...cell, textAlign: 'left', width: '30%' }}>Name</th>
            <th style={{ ...cell, textAlign: 'left', width: '24%' }}>Family name</th>
            <th style={{ ...cell, textAlign: 'left' }}>Remarks</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, n) => (
            <tr key={r.id} style={{ breakInside: 'avoid' }}>
              <td style={{ ...cell, textAlign: 'center' }}>{n + 1}</td>
              <td style={{ ...cell, fontWeight: 600 }}>{r.name}{r.baptismalName && r.baptismalName !== r.name ? ` (${r.baptismalName})` : ''}</td>
              <td style={cell}>{r.familyName ?? ''}{r.wardNo ? ` · W${r.wardNo}` : ''}</td>
              <td style={{ ...cell, whiteSpace: 'pre-line' }}>{r.notes ?? ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )

  return (
    <>
      <PageHeader title="Unauthorized members"
        subtitle="Members marked “Needs attention (UOR)”, with the notes that say why."
        actions={<Button variant="contained" startIcon={<Printer size={17} />} onClick={() => window.print()} disabled={rows.length === 0}>Print list</Button>} />
      {/* filters, in one row */}
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} sx={{ mb: 2, alignItems: { md: 'center' } }}>
        <TextField size="small" placeholder="Search name, family or remarks…" value={q} onChange={(e) => setQ(e.target.value)} sx={{ minWidth: 280 }}
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search size={16} /></InputAdornment> } }} />
        <TextField select size="small" label="Wards" value={picked} sx={{ minWidth: 220 }}
          slotProps={{ select: { multiple: true, renderValue: () => (!chosen || chosen.length === allWardNos.length ? 'All wards' : picked.length === 0 ? 'No ward chosen' : `${picked.length} chosen`) } }}
          onChange={(e) => { const v = (e.target.value as unknown as number[]).map(Number); setChosen(v.length === allWardNos.length ? null : v) }}>
          {(wards.data ?? []).map((w) => (
            <MenuItem key={w.id} value={w.wardNo}><Checkbox size="small" checked={picked.includes(w.wardNo)} sx={{ p: 0.5, mr: 1 }} />{w.wardNo}. {w.name}</MenuItem>
          ))}
          <MenuItem value={NO_WARD}><Checkbox size="small" checked={picked.includes(NO_WARD)} sx={{ p: 0.5, mr: 1 }} />Without a ward</MenuItem>
        </TextField>
        <Button size="small" onClick={() => setChosen(null)} disabled={!chosen}>All wards</Button>
        <Button size="small" onClick={() => setChosen([])} disabled={picked.length === 0}>Unselect all</Button>
        <TextField select size="small" label="Members" value={status} onChange={(e) => setStatus(e.target.value as 'Active' | 'all')} sx={{ minWidth: 200 }}>
          <MenuItem value="Active">Current members</MenuItem>
          <MenuItem value="all">All (also former members)</MenuItem>
        </TextField>
        <Box sx={{ flex: 1 }} />
        <Typography variant="body2" color="text.secondary">{rows.length.toLocaleString()} {rows.length === 1 ? 'member' : 'members'}</Typography>
      </Stack>

      {rows.length === 0
        ? <Alert severity={picked.length === 0 ? 'info' : 'success'}>{picked.length === 0 ? 'No ward chosen. Choose one or more wards.' : 'No members are marked “Needs attention (UOR)” here.'}</Alert>
        : (
          <Card>
            <Table size="small">
              <TableHead>
                <TableRow><TableCell sx={{ width: 50 }}>No.</TableCell><TableCell>Name</TableCell><TableCell>Family</TableCell><TableCell>Ward</TableCell><TableCell>Age</TableCell><TableCell>Remarks</TableCell></TableRow>
              </TableHead>
              <TableBody>
                {rows.map((r, n) => (
                  <TableRow key={r.id} hover className="row-link" onClick={() => nav(`/parishioners/${r.id}`)}>
                    <TableCell>{n + 1}</TableCell>
                    <TableCell sx={{ fontWeight: 650, whiteSpace: 'nowrap' }}>
                      {r.name}{r.baptismalName && r.baptismalName !== r.name ? <Typography component="span" variant="body2" color="text.secondary"> ({r.baptismalName})</Typography> : null}
                      {r.status !== 'Active' && <Typography component="span" variant="caption" color="text.secondary"> · {r.status}</Typography>}
                    </TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>{r.familyName ?? '—'}</TableCell>
                    <TableCell>{r.wardNo ?? '—'}</TableCell>
                    <TableCell>{r.age ?? '—'}</TableCell>
                    <TableCell sx={{ whiteSpace: 'pre-line', maxWidth: 420 }}>{r.notes || <Typography component="span" variant="body2" color="text.secondary">No remarks yet</Typography>}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}

      {printing && rows.length > 0 && createPortal(
        <>
          <style>{`
            .uor-print { display: none; }
            @media print {
              @page { size: A4 portrait; margin: 12mm; }
              #root { display: none !important; }
              .uor-print { display: block !important; color: #111; background: #fff; }
              html, body { background: #fff !important; }
            }
          `}</style>
          <div className="uor-print">{sheet}</div>
        </>,
        document.body,
      )}
    </>
  )
}
