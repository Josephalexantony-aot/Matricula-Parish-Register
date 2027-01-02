import { DateInput } from '../components/DateInput'
import { todayIso } from '../format'
import { Pager, usePageSize } from '../components/Pager'
import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link as RouterLink, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import {
  Box, Button, Card, MenuItem, Stack, Table, TableBody, TableCell, TableHead, TableRow, TableSortLabel, TextField, Typography,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import { api, qs, type Paged } from '../api'
import { ErrorBox, Loading, PageHeader, SearchBox } from '../components/common'
import { FieldValue } from '../components/fields'
import { useDebounced } from '../hooks'
import { recordPath, useModule, type FieldDef, type ModuleDef, type RecordData } from '../meta'
import { statusLabel } from '../format'
import { Printer } from 'lucide-react'


/** Generic searchable, sortable, filterable list for any module (driven by /api/meta). */
/**
 * `extraActions` are shown in the page header next to the "New …" button; `onNew` replaces that button's page with e.g. a modal;
 * `rowAction` adds a button at the right end of each row; `firstColumns` puts those columns first (the first one in bold);
 * `plainReferences` shows linked records (e.g. the family) as text rather than links, so the row's own click is the only link;
 * `extraColumns` adds computed columns, each placed after the column named in `after`.
 */
/** `sortKey`: a sort order the server knows for this column (ModuleDef.ExtraSorts), shown as the usual sort arrow. */
export interface ExtraColumn { key: string; label: string; after: string; render: (r: RecordData) => ReactNode; align?: 'left' | 'center' | 'right'; sortKey?: string }
export default function ModuleList({ moduleKey, extraActions, onNew, rowAction, firstColumns, plainReferences, extraColumns, hideColumns }: {
  moduleKey?: string; extraActions?: ReactNode; onNew?: () => void; rowAction?: (r: RecordData) => ReactNode
  firstColumns?: string[]; plainReferences?: boolean; extraColumns?: ExtraColumn[]; hideColumns?: string[]
}) {
  const params = useParams()
  const key = moduleKey ?? params.module
  const { module, isLoading, error } = useModule(key)
  if (isLoading) return <Loading />
  if (error || !module) return <ErrorBox error={error ?? new Error('Unknown module.')} />
  return <ListView key={module.key} m={module} extraActions={extraActions} onNew={onNew} rowAction={rowAction} firstColumns={firstColumns} plainReferences={plainReferences} extraColumns={extraColumns} hideColumns={hideColumns} />
}

function ListView({ m, extraActions, onNew, rowAction, firstColumns, plainReferences, extraColumns, hideColumns }: {
  m: ModuleDef; extraActions?: ReactNode; onNew?: () => void; rowAction?: (r: RecordData) => ReactNode; firstColumns?: string[]; plainReferences?: boolean
  extraColumns?: ExtraColumn[]; hideColumns?: string[]
}) {
  const nav = useNavigate()
  // Passed to the record page, so it can lead back here (e.g. Members › name rather than Families › family › name).
  const location = useLocation()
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
    const cols = m.fields.filter((f) => f.list && !hideColumns?.includes(f.key))
    const all = cols.some((f) => f.key === m.titleField) ? cols : [m.fields.find((f) => f.key === m.titleField)!, ...cols]
    if (!firstColumns?.length) return all
    const first = firstColumns.map((k) => all.find((c) => c.key === k)).filter((c): c is FieldDef => !!c)
    return [...first, ...all.filter((c) => !firstColumns.includes(c.key))]
  }, [m, firstColumns, hideColumns])
  const filterFields = m.fields.filter((f) => f.filter && !f.hidden)
  // a date filter is a range: <key>From / <key>To (this year, this month, one date, between dates)
  const filters = Object.fromEntries(filterFields.flatMap((f) => f.type === 'Date'
    ? [[`${f.key}From`, sp.get(`${f.key}From`) ?? ''], [`${f.key}To`, sp.get(`${f.key}To`) ?? '']]
    : [[f.key, sp.get(f.key) ?? '']]))

  const [size, setSize] = usePageSize(`m:${m.key}`)
  const list = useQuery({
    queryKey: ['m', m.key, q, page, size, sort, desc, filters],
    queryFn: () => api.get<Paged<RecordData>>(`/m/${m.key}${qs({ q, page, pageSize: size, sort, desc, ...filters })}`),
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
            {m.key === 'tombs' && <Button variant="outlined" startIcon={<Printer size={17} />} component={RouterLink} to="/reports/tombs-list">Print list</Button>}
            {m.canCreate && (onNew
              ? <Button variant="contained" startIcon={<AddIcon />} onClick={onNew}>New {m.singular.toLowerCase()}</Button>
              : <Button variant="contained" startIcon={<AddIcon />} component={RouterLink} to={`/m/${m.key}/new`}>New {m.singular.toLowerCase()}</Button>)}
          </>
        )} />
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ mb: 2, flexWrap: 'wrap', alignItems: { md: 'center' } }} useFlexGap>
        {m.fields.some((f) => f.search) && <SearchBox value={text} onChange={setText} placeholder={`Search ${m.title.toLowerCase()}…`} />}
        {filterFields.map((f) => f.type === 'Date'
          ? <DateFilter key={f.key} field={f} from={filters[`${f.key}From`]} to={filters[`${f.key}To`]}
              onChange={(from, to) => update({ [`${f.key}From`]: from, [`${f.key}To`]: to })} />
          : <FilterInput key={f.key} field={f} value={filters[f.key]} onChange={(v) => update({ [f.key]: v })} />)}
        {m.key === 'marriages' && (
          <JubileeFilter years={sp.get('jubilee')} year={sp.get('jyear')}
            onChange={(years, year) => {
              const n = Number(years), y = Number(year) || new Date().getFullYear()
              const wed = n > 0 ? y - n : null
              update({ jubilee: years, jyear: years ? String(y) : null, dateOfMarriageFrom: wed ? `${wed}-01-01` : null, dateOfMarriageTo: wed ? `${wed}-12-31` : null })
            }} />
        )}
        {m.key === 'marriages' && (
          <Button variant="outlined" startIcon={<Printer size={17} />} component={RouterLink}
            to={`/reports/marriage-list${qs({ jubilee: sp.get('jubilee'), jyear: sp.get('jyear'), from: filters.dateOfMarriageFrom, to: filters.dateOfMarriageTo, q })}`}>
            Print list
          </Button>
        )}
      </Stack>
      {list.isLoading ? <Loading /> : list.error ? <ErrorBox error={list.error} /> : (
        <Card>
          <Table size="small">
            <TableHead>
              <TableRow>
                {columns.map((c) => (
                  <Fragment key={c.key}>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>
                    <TableSortLabel active={activeSort === c.key} direction={activeSort === c.key && activeDesc ? 'desc' : 'asc'}
                      onClick={() => update({ sort: c.key, desc: activeSort === c.key && !activeDesc ? '1' : '0' }, false)}>
                      {c.label}
                    </TableSortLabel>
                  </TableCell>
                  {extraColumns?.filter((x) => x.after === c.key).map((x) => (
                    <TableCell key={x.key} align={x.align} sx={{ whiteSpace: 'nowrap' }}>
                      {x.sortKey
                        ? <TableSortLabel active={activeSort === x.sortKey} direction={activeSort === x.sortKey && activeDesc ? 'desc' : 'asc'}
                            onClick={() => update({ sort: x.sortKey!, desc: activeSort === x.sortKey && !activeDesc ? '1' : '0' }, false)}>{x.label}</TableSortLabel>
                        : x.label}
                    </TableCell>
                  ))}
                  </Fragment>
                ))}
                {rowAction && <TableCell />}
              </TableRow>
            </TableHead>
            <TableBody>
              {list.data!.items.map((r) => (
                <TableRow key={r.id} hover className="row-link" onClick={() => nav(recordPath(m, r.id), { state: { from: `${location.pathname}${location.search}` } })}>
                  {columns.map((c, ci) => (
                    <Fragment key={c.key}>
                      <TableCell sx={{ ...(firstColumns && ci === 0 && { fontWeight: 650 }), ...(c.key === 'name' && { whiteSpace: 'nowrap' }) }}>
                        <FieldValue field={c} record={r} plain={plainReferences} />
                      </TableCell>
                      {extraColumns?.filter((x) => x.after === c.key).map((x) => <TableCell key={x.key} align={x.align}>{x.render(r)}</TableCell>)}
                    </Fragment>
                  ))}
                  {/* the row opens the record; the button does its own thing */}
                  {rowAction && <TableCell align="right" sx={{ width: 1, whiteSpace: 'nowrap' }} onClick={(e) => e.stopPropagation()}>{rowAction(r)}</TableCell>}
                </TableRow>
              ))}
              {list.data!.items.length === 0 && (
                <TableRow><TableCell colSpan={columns.length + (extraColumns?.length ?? 0) + (rowAction ? 1 : 0)}><Typography color="text.secondary" sx={{ py: 2 }}>Nothing found.</Typography></TableCell></TableRow>
              )}
            </TableBody>
          </Table>
          <Pager count={list.data!.total} page={page} size={size} onSize={setSize}
            onPage={(p) => update({ page: p > 1 ? String(p) : null }, false)} />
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

/**
 * A date filter: All, This year, This month, A particular date (calendar) or Between dates (two calendars).
 * Kept in the address as <key>From / <key>To, which the server filters on.
 */
function DateFilter({ field, from, to, onChange }: { field: FieldDef; from: string; to: string; onChange: (from: string | null, to: string | null) => void }) {
  const today = todayIso()
  const yearFrom = `${today.slice(0, 4)}-01-01`, yearTo = `${today.slice(0, 4)}-12-31`
  const monthFrom = `${today.slice(0, 7)}-01`
  const monthTo = (() => { const d = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0); return `${today.slice(0, 7)}-${String(d.getDate()).padStart(2, '0')}` })()
  const derived = !from && !to ? 'all' : from === yearFrom && to === yearTo ? 'year' : from === monthFrom && to === monthTo ? 'month' : from && from === to ? 'date' : 'range'
  const [mode, setMode] = useState(derived)
  useEffect(() => { if (from || to) setMode(derived) }, [from, to]) // eslint-disable-line react-hooks/exhaustive-deps
  const choose = (m: string) => {
    setMode(m)
    if (m === 'all') onChange(null, null)
    else if (m === 'year') onChange(yearFrom, yearTo)
    else if (m === 'month') onChange(monthFrom, monthTo)
    else if (m === 'date') onChange(from && from === to ? from : null, from && from === to ? to : null)
  }
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
      <TextField select label={field.label} value={mode} onChange={(e) => choose(e.target.value)} sx={{ minWidth: 180, maxWidth: 220 }}>
        <MenuItem value="all">All</MenuItem>
        <MenuItem value="year">This year</MenuItem>
        <MenuItem value="month">This month</MenuItem>
        <MenuItem value="date">A particular date…</MenuItem>
        <MenuItem value="range">Between dates…</MenuItem>
      </TextField>
      {mode === 'date' && (
        <Box sx={{ width: 170 }}><DateInput label="Date" value={from || null} onChange={(v) => onChange(v, v)} /></Box>
      )}
      {mode === 'range' && (
        <>
          <Box sx={{ width: 170 }}><DateInput label="From" value={from || null} onChange={(v) => onChange(v, to || null)} /></Box>
          <Box sx={{ width: 170 }}><DateInput label="To" value={to || null} onChange={(v) => onChange(from || null, v)} /></Box>
        </>
      )}
    </Stack>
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

/**
 * Marriage Register: the couples celebrating a jubilee — 10, 25, 50 or 60 years, or any number of years — in a year (this
 * year unless changed). It sets the date-of-marriage filter to the wedding year (e.g. a 25th jubilee in 2026: married in 2001).
 */
function JubileeFilter({ years, year, onChange }: { years: string | null; year: string | null; onChange: (years: string | null, year: string | null) => void }) {
  const preset = ['10', '25', '50', '60']
  const [other, setOther] = useState(!!years && !preset.includes(years))
  const y = year ?? String(new Date().getFullYear())
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
      <TextField select size="small" label="Jubilee" value={other ? 'other' : years ?? ''} sx={{ minWidth: 150 }}
        onChange={(e) => {
          const v = e.target.value
          if (v === 'other') { setOther(true); return }
          setOther(false); onChange(v || null, v ? y : null)
        }}>
        <MenuItem value="">All marriages</MenuItem>
        {preset.map((n) => <MenuItem key={n} value={n}>{n} years</MenuItem>)}
        <MenuItem value="other">Other number of years…</MenuItem>
      </TextField>
      {other && (
        <TextField size="small" type="number" label="Years" value={years ?? ''} sx={{ width: 90 }}
          onChange={(e) => onChange(e.target.value || null, y)} slotProps={{ htmlInput: { min: 1, max: 99 } }} />
      )}
      {(years || other) && (
        <TextField size="small" type="number" label="In the year" value={y} sx={{ width: 110 }}
          onChange={(e) => onChange(years, e.target.value || null)} slotProps={{ htmlInput: { min: 1900, max: 2200 } }} />
      )}
    </Stack>
  )
}
