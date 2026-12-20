import { useEffect, useState } from 'react'
import { Link as RouterLink, useNavigate } from 'react-router-dom'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Button, Card, MenuItem, Stack, Table, TableBody, TableCell, TableHead, TablePagination, TableRow, TextField, Typography } from '@mui/material'
import { api, qs, type FamilyRow, type Paged, type Ward } from '../api'
import { ErrorBox, Loading, PageHeader, SearchBox } from '../components/common'
import { Printer } from 'lucide-react'
import { STATUS_LABELS, StatusTag } from './FamilyDetail'
import { useDebounced, useListState } from '../hooks'

const PAGE_SIZE = 25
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
  const list = useQuery({
    queryKey: ['families', q, wardId, status, page],
    queryFn: () => api.get<Paged<FamilyRow>>(`/families${qs({ q, wardId, status, page, pageSize: PAGE_SIZE })}`),
    placeholderData: keepPreviousData,
  })

  return (
    <>
      <PageHeader title="Families" subtitle="Search by family name, family number, head of family, place or any member's name."
        actions={<Button variant="outlined" startIcon={<Printer size={18} />} component={RouterLink} to="/reports/family-list">Print list</Button>} />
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
                  <TableCell align="right">{f.memberCount}</TableCell>
                </TableRow>
              ))}
              {list.data!.items.length === 0 && (
                <TableRow><TableCell colSpan={6}><Typography color="text.secondary" sx={{ py: 2 }}>No families match your search.</Typography></TableCell></TableRow>
              )}
            </TableBody>
          </Table>
          <TablePagination
            component="div" count={list.data!.total} page={page - 1} rowsPerPage={PAGE_SIZE} rowsPerPageOptions={[]}
            onPageChange={(_, p) => set({ page: p + 1 })}
          />
        </Card>
      )}
    </>
  )
}
