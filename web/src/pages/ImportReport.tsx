import { useMemo, useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Alert, Box, Card, CardContent, Link, MenuItem, Table, TableBody, TableCell, TableHead, TablePagination, TableRow, TextField, Typography } from '@mui/material'
import { api, type ImportReport } from '../api'
import { ErrorBox, Loading, PageHeader } from '../components/common'
import { fmtDateTime } from '../format'

const tableNames: Record<string, string> = {
  wards: 'Wards', families: 'Families', parishioners: 'Parishioners', baptism_register: 'Baptism register', certificate_issue: 'Certificates',
}

export default function ImportReportPage() {
  const { data: r, isLoading, error } = useQuery({ queryKey: ['import'], queryFn: () => api.get<ImportReport | null>('/import/latest') })
  const [kind, setKind] = useState('')
  const [showReviewed, setShowReviewed] = useState(false)
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(50)
  const kinds = useMemo(() => {
    const m = new Map<string, number>()
    r?.Issues.filter((i) => showReviewed || i.Open !== false).forEach((i) => m.set(`${i.Table}: ${i.Kind}`, (m.get(`${i.Table}: ${i.Kind}`) ?? 0) + 1))
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [r, showReviewed])

  if (isLoading) return <Loading />
  if (error) return <ErrorBox error={error} />
  if (!r) return <Alert severity="info">No data has been imported from the old system yet.</Alert>

  const open = r.OpenIssues ?? r.Issues.length
  const reviewed = r.Issues.length - open
  const shown = r.Issues.filter((i) => (showReviewed || i.Open !== false) && (!kind || `${i.Table}: ${i.Kind}` === kind))

  return (
    <>
      <PageHeader title="Import report" subtitle={`Imported from ${r.SourcePath} on ${fmtDateTime(r.FinishedAt)}`} />
      <Alert severity="info" sx={{ mb: 2 }}>
        Many findings in this list can come from one entry that the old system saved again and again (identical copies). Check{' '}
        <Link component={RouterLink} to="/cleanup">Data clean-up</Link> first: it lists them and removes the extra copies safely, which also shortens the rest of this report.
      </Alert>

      <Alert severity={open > 0 ? 'warning' : 'success'} sx={{ mb: 2 }}>
        <b>{open.toLocaleString()}</b> finding{open === 1 ? '' : 's'} still need attention.{' '}
        {reviewed > 0 && <>{reviewed.toLocaleString()} are already reviewed (the record was removed, for example by the data clean-up, or edited after the import).{' '}
          <Link component="button" type="button" onClick={() => { setShowReviewed((v) => !v); setPage(0) }} sx={{ verticalAlign: 'baseline' }}>{showReviewed ? 'Hide the reviewed ones' : 'Show them too'}</Link></>}
      </Alert>

      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, mb: 3 }}>
        <Card>
          <CardContent>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>Records imported</Typography>
            <Table size="small">
              <TableHead><TableRow><TableCell>Data</TableCell><TableCell align="right">In old system</TableCell><TableCell align="right">Imported</TableCell></TableRow></TableHead>
              <TableBody>
                {Object.entries(r.Counts).map(([t, [read, saved]]) => (
                  <TableRow key={t}>
                    <TableCell>{tableNames[t] ?? t}</TableCell>
                    <TableCell align="right">{read.toLocaleString()}</TableCell>
                    <TableCell align="right" sx={{ color: read === saved ? 'success.main' : 'error.main', fontWeight: 600 }}>{saved.toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>Handled automatically (no action needed)</Typography>
            <Table size="small">
              <TableBody>
                {Object.entries(r.Notes).sort((a, b) => b[1] - a[1]).map(([what, n]) => (
                  <TableRow key={what}><TableCell align="right" sx={{ width: 70 }}>{n.toLocaleString()}</TableCell><TableCell>{what}</TableCell></TableRow>
                ))}
              </TableBody>
            </Table>
            {r.MissingTablesOrColumns.length > 0 && (
              <Alert severity="info" sx={{ mt: 2 }}>Not present in this version of the old system: {r.MissingTablesOrColumns.join('; ')}</Alert>
            )}
          </CardContent>
        </Card>
      </Box>

      <Typography variant="h6" sx={{ mb: 1 }}>Records to review ({showReviewed ? r.Issues.length : open})</Typography>
      <TextField select label="Show" value={kind} onChange={(e) => { setKind(e.target.value); setPage(0) }} sx={{ maxWidth: 420, mb: 2 }}>
        <MenuItem value="">All ({showReviewed ? r.Issues.length : open})</MenuItem>
        {kinds.map(([k, n]) => <MenuItem key={k} value={k}>{k} ({n})</MenuItem>)}
      </TextField>
      <Card>
        <Table size="small">
          <TableHead><TableRow><TableCell>Data</TableCell><TableCell>Old system id</TableCell><TableCell>Issue</TableCell></TableRow></TableHead>
          <TableBody>
            {shown.slice(page * pageSize, page * pageSize + pageSize).map((i, n) => (
              <TableRow key={n}><TableCell>{tableNames[i.Table] ?? i.Table}</TableCell><TableCell>{i.LegacyId}</TableCell><TableCell>{i.Message}</TableCell></TableRow>
            ))}
          </TableBody>
        </Table>
        <TablePagination component="div" count={shown.length} page={Math.min(page, Math.max(0, Math.ceil(shown.length / pageSize) - 1))} rowsPerPage={pageSize}
          rowsPerPageOptions={[25, 50, 100, 200]} onPageChange={(_, p) => setPage(p)} onRowsPerPageChange={(e) => { setPageSize(+e.target.value); setPage(0) }} />
      </Card>
    </>
  )
}
