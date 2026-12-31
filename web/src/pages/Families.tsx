import { Pager, usePageSize } from '../components/Pager'
import { useEffect, useState } from 'react'
import { Link as RouterLink, useNavigate, useLocation } from 'react-router-dom'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Box, Button, ButtonBase, Card, MenuItem, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Tooltip, Typography } from '@mui/material'
import { api, qs, type FamilyRow, type Paged, type Ward } from '../api'
import { ErrorBox, Loading, PageHeader, SearchBox } from '../components/common'
import { BookOpen, ChevronDown, Plus, Printer, Users, UserPlus } from 'lucide-react'
import { useModule } from '../meta'
import { NewRecordDialog } from '../components/RecordDialog'
import { STATUS_LABELS, StatusTag } from './FamilyDetail'
import { useDebounced, useListState } from '../hooks'

const MAL_FONT = '"Nirmala UI", "Noto Sans Malayalam", "Segoe UI", sans-serif'
const STATUSES = ['Active', 'TempTransferred', 'TransferredOut']

export default function Families() {
  const nav = useNavigate()
  const { q, page, params, set } = useListState()
  const [text, setText] = useState(q)
  const debounced = useDebounced(text)
  useEffect(() => { if (debounced !== q) set({ q: debounced }) }, [debounced]) // eslint-disable-line react-hooks/exhaustive-deps

  const wardId = params.get('ward') ?? ''
  const status = params.get('status') ?? 'Active'
  const setParam = (key: string, value: string, empty: string) => {
    const p = new URLSearchParams(params)
    if (value && value !== empty) p.set(key, value); else p.delete(key)
    p.delete('page')
    nav({ search: p.toString() }, { replace: true })
  }
  const wards = useQuery({ queryKey: ['wards'], queryFn: () => api.get<Ward[]>('/wards') })
  const familyModule = useModule('families').module
  const [adding, setAdding] = useState(false)
  // Opened from a ward (Wards → Families) or with a ward chosen in the filter: new families start in that ward.
  const ward = wards.data?.find((w) => w.id === wardId)
  const [size, setSize] = usePageSize('families')
  const list = useQuery({
    queryKey: ['families', q, wardId, status, page, size],
    queryFn: () => api.get<Paged<FamilyRow>>(`/families${qs({ q, wardId, status, page, pageSize: size })}`),
    placeholderData: keepPreviousData,
  })

  return (
    <>
      <PageHeader title="Families" subtitle="Search by family name, family number, head of family, place or any member's name."
        actions={<>
          {/* the print page starts with the ward chosen here */}
          <Button variant="outlined" startIcon={<Printer size={18} />} component={RouterLink} to={`/reports/family-list?ward=${wardId}`}>Print family list</Button>
          <Button variant="outlined" startIcon={<BookOpen size={18} />} component={RouterLink} to={`/reports/aalmasthithi-book${wardId ? `?ward=${wardId}` : ''}`}>Print Athmasthithi book</Button>
          {familyModule?.canCreate && <Button variant="contained" startIcon={<Plus size={18} />} onClick={() => setAdding(true)}>New family</Button>}
        </>} />
      {familyModule && (
        <NewRecordDialog m={familyModule} open={adding} onClose={() => setAdding(false)} columns={2}
          note="The same form as Edit family. Members are added on the family's page, which opens after saving."
          initial={{ status: 'Active', ...(ward ? { wardId: ward.id, wardIdTitle: ward.name } : {}) }}
          onSaved={(id) => nav(`/families/${id}`)} />
      )}
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ mb: 2, alignItems: { md: 'center' } }}>
        <SearchBox value={text} onChange={setText} placeholder="Search families…" />
        <TextField
          select label="Ward" value={wardId} sx={{ maxWidth: 260 }}
          onChange={(e) => setParam('ward', e.target.value, '')}
        >
          <MenuItem value="">All wards</MenuItem>
          {wards.data?.map((w) => <MenuItem key={w.id} value={w.id}>{w.wardNo}. {w.name}</MenuItem>)}
        </TextField>
        <TextField select label="Status" value={status} sx={{ minWidth: 220 }}
          onChange={(e) => setParam('status', e.target.value, 'Active')}>
          {STATUSES.map((s) => <MenuItem key={s} value={s}>{STATUS_LABELS[s] ?? s}</MenuItem>)}
          <MenuItem value="all">All families</MenuItem>
        </TextField>
      </Stack>

      {list.isLoading ? <Loading /> : list.error ? <ErrorBox error={list.error} /> : (
        <Card>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>No.</TableCell><TableCell>Family</TableCell><TableCell>Head of family</TableCell>
                <TableCell>Ward</TableCell><TableCell>Place</TableCell><TableCell align="right">Members</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {list.data!.items.map((f) => (
                <TableRow key={f.id} hover className="row-link" onClick={() => nav(`/families/${f.id}`)}>
                  <TableCell>{f.familyNo}{f.registerBookNo ? <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>B{f.registerBookNo}/P{f.registerPageNo ?? '–'}</Typography> : null}</TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                      <span>{f.name}</span>
                      {f.nameMalayalam && <Typography variant="body2" color="text.secondary" sx={{ fontFamily: MAL_FONT }}>{f.nameMalayalam}</Typography>}
                      <StatusTag status={f.status} />
                    </Stack>
                  </TableCell>
                  <TableCell>{f.headPerson}</TableCell>
                  <TableCell>{f.ward ? `${f.ward.wardNo}. ${f.ward.name}` : ''}</TableCell>
                  <TableCell>{f.place}</TableCell>
                  <TableCell align="right" onClick={(e) => e.stopPropagation()}><MembersDropdown family={f} /></TableCell>
                </TableRow>
              ))}
              {list.data!.items.length === 0 && (
                <TableRow><TableCell colSpan={6}><Typography color="text.secondary" sx={{ py: 2 }}>No families match your search.</Typography></TableCell></TableRow>
              )}
            </TableBody>
          </Table>
          <Pager count={list.data!.total} page={page} size={size} onSize={setSize} onPage={(p) => set({ page: p })} />
        </Card>
      )}
    </>
  )
}

/**
 * The member count as a small drop-down: hovering (or clicking) it lists the family's current members;
 * clicking a name opens that member's page. Clicks here do not open the family.
 */
function MembersDropdown({ family }: { family: FamilyRow }) {
  const nav = useNavigate()
  const here = useLocation()
  const [open, setOpen] = useState(false)
  const label = `${family.memberCount} ${family.memberCount === 1 ? 'Member' : 'Members'}`
  // Add member for this family: the family (and its phone) filled in; after saving, back to this list
  const addMember = () => {
    setOpen(false)
    nav(`/m/parishioners/new?familyId=${family.id}&familyIdTitle=${encodeURIComponent(family.name)}`
      + `${family.phone ? `&phone=${encodeURIComponent(family.phone)}` : ''}&returnTo=${encodeURIComponent(here.pathname + here.search)}`)
  }
  return (
    <Tooltip open={open} onOpen={() => setOpen(true)} onClose={() => setOpen(false)} placement="bottom-end" enterDelay={120} leaveDelay={150}
      slotProps={{ tooltip: { sx: (t) => ({
        p: 0.75, maxWidth: 320, borderRadius: '12px', color: 'text.primary', bgcolor: 'background.paper',
        border: `1px solid ${t.palette.divider}`, boxShadow: '0 12px 32px -10px rgba(0,0,0,0.35)',
      }) } }}
      title={
        <Box sx={{ maxHeight: 320, overflowY: 'auto' }}>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', px: 1, pt: 0.25, pb: 0.5, fontWeight: 700 }}>
            {family.memberCount === 0 ? 'No members yet' : `${family.memberCount} member${family.memberCount === 1 ? '' : 's'} · click a name to open`}
          </Typography>
          {family.members.map((m) => (
            <ButtonBase key={m.id} onClick={() => { setOpen(false); nav(`/parishioners/${m.id}`) }}
              sx={{ display: 'flex', width: '100%', justifyContent: 'space-between', gap: 2, px: 1, py: 0.6, borderRadius: '8px', textAlign: 'left',
                '&:hover': { bgcolor: 'action.hover' } }}>
              <Typography variant="body2" sx={{ fontWeight: m.isFamilyHead ? 700 : 500 }}>{m.name}</Typography>
              <Typography variant="caption" color="text.secondary" noWrap>{m.isFamilyHead ? 'Head' : m.familyPosition ?? ''}</Typography>
            </ButtonBase>
          ))}
          {/* at the end of the list: add a new member to this family */}
          <Box sx={{ borderTop: 1, borderColor: 'divider', mt: 0.5, pt: 0.5 }}>
            <ButtonBase onClick={addMember}
              sx={{ display: 'flex', width: '100%', justifyContent: 'flex-start', gap: 1, px: 1, py: 0.7, borderRadius: '8px', color: 'primary.main',
                fontWeight: 700, fontSize: 14, '&:hover': { bgcolor: 'rgba(var(--accent-rgb), 0.10)' } }}>
              <UserPlus size={16} /> Add member
            </ButtonBase>
          </Box>
        </Box>
      }>
      <ButtonBase onClick={() => setOpen((o) => !o)} aria-label={`${family.memberCount} members — show names`}
        sx={{
          // the theme's accent colour, so it reads as something to open (follows the colour theme and dark mode)
          gap: 0.6, pl: 1, pr: 0.9, py: 0.45, borderRadius: 999, fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap',
          color: 'primary.main', border: '1px solid rgba(var(--accent-rgb), 0.35)',
          bgcolor: open ? 'rgba(var(--accent-rgb), 0.22)' : 'rgba(var(--accent-rgb), 0.10)',
          transition: 'background-color .15s ease, box-shadow .15s ease',
          '&:hover': { bgcolor: 'rgba(var(--accent-rgb), 0.18)', boxShadow: '0 4px 12px -4px rgba(var(--accent-rgb), 0.45)' },
        }}>
        <Users size={14} />{label}<ChevronDown size={14} style={{ opacity: 0.7, transform: open ? 'rotate(180deg)' : undefined, transition: 'transform .15s' }} />
      </ButtonBase>
    </Tooltip>
  )
}
