import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import {
  Button, Card, MenuItem, Stack, Table, TableBody, TableCell, TableHead, TablePagination, TableRow, TableSortLabel, TextField, Typography,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import { api, qs, type Paged } from '../api'
import { ErrorBox, Loading, PageHeader, SearchBox } from '../components/common'
import { FieldValue } from '../components/fields'
import { useDebounced } from '../hooks'
import { recordPath, useModule, type FieldDef, type ModuleDef, type RecordData } from '../meta'
import { statusLabel } from '../format'

const PAGE_SIZE = 25

/** Generic searchable, sortable, filterable list for any module (driven by /api/meta). */
/** `extraActions` are shown in the page header next to the "New …" button. */
export default function ModuleList({ moduleKey, extraActions }: { moduleKey?: string; extraActions?: ReactNode }) {
  const params = useParams()
  const key = moduleKey ?? params.module
  const { module, isLoading, error } = useModule(key)
  if (isLoading) return <Loading />
  if (error || !module) return <ErrorBox error={error ?? new Error('Unknown module.')} />
  return <ListView key={module.key} m={module} extraActions={extraActions} />
}

function ListView({ m, extraActions }: { m: ModuleDef; extraActions?: ReactNode }) {
  const nav = useNavigate()
  const [sp, setSp] = useSearchParams()
  const q = sp.get('q') ?? ''
  const page = Number(sp.get('page') ?? '1') || 1
  const sort = sp.get('sort') ?? undefined
  const desc = sp.get('desc') === '1' ? true : sp.get('desc') === '0' ? false : undefined
  const [text, setText] = useState(q)
  const debounced = useDebounced(text)

  const update = (changes: Record<string, string | null>, resetPage = true) => {
    const p = new URLSearchParams(sp)
    for (const [k, v] of Object.entries(changes)) { if (v) p.set(k, v); else p.delete(k) }
    if (resetPage) p.delete('page')
    setSp(p, { replace: true })
  }
  useEffect(() => { if (debounced !== q) update({ q: debounced }) }, [debounced]) // eslint-disable-line react-hooks/exhaustive-deps

  const columns = useMemo(() => {
    const cols = m.fields.filter((f) => f.list)
    return cols.some((f) => f.key === m.titleField) ? cols : [m.fields.find((f) => f.key === m.titleField)!, ...cols]
  }, [m])
  const filterFields = m.fields.filter((f) => f.filter)
  const filters = Object.fromEntries(filterFields.map((f) => [f.key, sp.get(f.key) ?? '']))

  const list = useQuery({
    queryKey: ['m', m.key, q, page, sort, desc, filters],
    queryFn: () => api.get<Paged<RecordData>>(`/m/${m.key}${qs({ q, page, pageSize: PAGE_SIZE, sort, desc, ...filters })}`),
    placeholderData: keepPreviousData,
  })

  const activeSort = sort ?? m.defaultSort
  const activeDesc = desc ?? (sort ? false : m.defaultSortDesc)

  return (
    <>
      <PageHeader title={m.title} subtitle={m.description ?? undefined}
        actions={(extraActions || m.canCreate) && (
          <>
            {extraActions}
            {m.canCreate && <Button variant="contained" startIcon={<AddIcon />} component={RouterLink} to={`/m/${m.key}/new`}>New {m.singular.toLowerCase()}</Button>}
          </>
        )} />
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ mb: 2, flexWrap: 'wrap', alignItems: { md: 'center' } }} useFlexGap>
        {m.fields.some((f) => f.search) && <SearchBox value={text} onChange={setText} placeholder={`Search ${m.title.toLowerCase()}…`} />}
        {filterFields.map((f) => <FilterInput key={f.key} field={f} value={filters[f.key]} onChange={(v) => update({ [f.key]: v })} />)}
      </Stack>
      {list.isLoading ? <Loading /> : list.error ? <ErrorBox error={list.error} /> : (
        <Card>
          <Table size="small">
            <TableHead>
              <TableRow>
                {columns.map((c) => (
                  <TableCell key={c.key}>
                    <TableSortLabel active={activeSort === c.key} direction={activeSort === c.key && activeDesc ? 'desc' : 'asc'}
                      onClick={() => update({ sort: c.key, desc: activeSort === c.key && !activeDesc ? '1' : '0' }, false)}>
                      {c.label}
                    </TableSortLabel>
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {list.data!.items.map((r) => (
                <TableRow key={r.id} hover className="row-link" onClick={() => nav(recordPath(m, r.id))}>
                  {columns.map((c) => <TableCell key={c.key}><FieldValue field={c} record={r} /></TableCell>)}
                </TableRow>
              ))}
              {list.data!.items.length === 0 && (
                <TableRow><TableCell colSpan={columns.length}><Typography color="text.secondary" sx={{ py: 2 }}>Nothing found.</Typography></TableCell></TableRow>
              )}
            </TableBody>
          </Table>
          <TablePagination component="div" count={list.data!.total} page={page - 1} rowsPerPage={PAGE_SIZE} rowsPerPageOptions={[]}
            onPageChange={(_, p) => update({ page: p > 0 ? String(p + 1) : null }, false)} />
        </Card>
      )}
    </>
  )
}

function FilterInput({ field, value, onChange }: { field: FieldDef; value: string; onChange: (v: string | null) => void }) {
  const sx = { minWidth: 180, maxWidth: 260 }
  if (field.type === 'Reference') return <RefFilter field={field} value={value} onChange={onChange} />
  if (field.type === 'Year' || field.type === 'Integer')
    return <TextField label={field.label} type="number" value={value} onChange={(e) => onChange(e.target.value || null)} sx={sx} />
  const options: [string, string][] =
    field.type === 'Sex' ? [['M', 'Male'], ['F', 'Female']]
      : field.type === 'Bool' ? [['true', 'Yes'], ['false', 'No']]
        : (field.options ?? []).map((o) => [o, statusLabel[o] ?? o])
  return (
    <TextField select label={field.label} value={value} onChange={(e) => onChange(e.target.value || null)} sx={sx}>
      <MenuItem value="">All</MenuItem>
      {options.map(([v, l]) => <MenuItem key={v} value={v}>{l}</MenuItem>)}
    </TextField>
  )
}

function RefFilter({ field, value, onChange }: { field: FieldDef; value: string; onChange: (v: string | null) => void }) {
  // Small reference lists (wards, classifications…) are shown as a dropdown.
  const opts = useQuery({ queryKey: ['lookup-all', field.ref], queryFn: () => api.get<{ id: string; title: string }[]>(`/m/${field.ref}/lookup?take=500`), staleTime: 60_000 })
  return (
    <TextField select label={field.label} value={value} onChange={(e) => onChange(e.target.value || null)} sx={{ minWidth: 200, maxWidth: 280 }}>
      <MenuItem value="">All</MenuItem>
      {opts.data?.map((o) => <MenuItem key={o.id} value={o.id}>{o.title}</MenuItem>)}
    </TextField>
  )
}
