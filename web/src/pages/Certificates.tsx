import { DeleteCertificateButton } from '../components/DeleteCertificate'
import { Pager, usePageSize } from '../components/Pager'
import { useEffect, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Link as RouterLink } from 'react-router-dom'
import PrintIcon from '@mui/icons-material/PrintOutlined'
import DownloadIcon from '@mui/icons-material/FileDownloadOutlined'
import { useAuth } from '../auth'
import { Alert, Button, Card, CircularProgress, MenuItem, Tooltip, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material'
import { api, qs, type CertificateRow, type Paged } from '../api'
import { ErrorBox, Loading, PageHeader, SearchBox } from '../components/common'
import { fmtDate } from '../format'
import { useDebounced, useListState } from '../hooks'

const EXPORT_LIMIT = 5000

/** Downloads every certificate matching the search and type on screen, as a CSV file that opens in Excel. */
async function downloadList(q: string, type: string): Promise<{ count: number; capped: boolean }> {
  const rows: CertificateRow[] = []
  let total = 0
  for (let page = 1; rows.length < EXPORT_LIMIT; page++) {
    const r = await api.get<Paged<CertificateRow>>(`/certificates${qs({ q, type, page, pageSize: 100 })}`)
    total = r.total; rows.push(...r.items)
    if (r.items.length < 100 || rows.length >= r.total) break
  }
  const esc = (v: unknown) => { const t = v == null ? '' : String(v); return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t }
  const lines = [['Certificate No.', 'Original No. (old system)', 'Certificate', 'Name', 'House', 'Issued on', 'Signed by', 'Received by'].map(esc).join(',')]
  for (const c of rows.slice(0, EXPORT_LIMIT))
    lines.push([c.serialNo, c.originalNo ?? '', c.certificateType, c.name, c.houseName ?? '', c.issueDate ? fmtDate(c.issueDate) : '', c.signedBy ?? '', c.receivedBy ?? ''].map(esc).join(','))
  // UTF-8 with BOM so Excel shows Malayalam correctly.
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `certificates-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  return { count: Math.min(rows.length, EXPORT_LIMIT), capped: total > EXPORT_LIMIT }
}

/** Certificates from the old system that could not be matched to a record cannot be reprinted. */
export const canReprint = (c: Pick<CertificateRow, 'sourceId' | 'typeKey'>) => !!c.sourceId && c.typeKey !== 'legacy'

export default function Certificates() {
  const { canEdit } = useAuth()
  const [exporting, setExporting] = useState(false)
  const [exportNote, setExportNote] = useState<string | null>(null)
  const { q, page, set } = useListState()
  const [text, setText] = useState(q)
  const [type, setType] = useState('')
  const debounced = useDebounced(text)
  useEffect(() => { if (debounced !== q) set({ q: debounced }) }, [debounced]) // eslint-disable-line react-hooks/exhaustive-deps

  const [size, setSize] = usePageSize('certificates')
  const list = useQuery({
    queryKey: ['certificates', q, type, page, size],
    queryFn: () => api.get<Paged<CertificateRow> & { types: { key: string; name: string }[] }>(`/certificates${qs({ q, type, page, pageSize: size })}`),
    placeholderData: keepPreviousData,
  })

  return (
    <>
      <PageHeader title="Certificates" subtitle="Every certificate issued, newest first. Click one to reprint it." actions={<><Tooltip title="Downloads what is shown (the current search and type). The file contains personal details: share it with care."><span><Button variant="outlined" startIcon={exporting ? <CircularProgress size={16} /> : <DownloadIcon />} disabled={exporting} onClick={async () => { setExporting(true); setExportNote(null); try { const r = await downloadList(q, type); setExportNote(`Downloaded ${r.count.toLocaleString()} certificates${r.capped ? ` (the first ${EXPORT_LIMIT.toLocaleString()}; search to narrow the list)` : ''}. Opens in Excel.`) } catch { setExportNote('The list could not be downloaded.') } finally { setExporting(false) } }}>Download list</Button></span></Tooltip>{canEdit && <Button variant="contained" startIcon={<PrintIcon />} component={RouterLink} to="/issue">Issue a certificate</Button>}</>} />
      {exportNote && <Alert severity="success" onClose={() => setExportNote(null)} sx={{ mb: 2 }}>{exportNote}</Alert>}
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ mb: 2 }}>
        <SearchBox value={text} onChange={setText} placeholder="Search by name, house, certificate no. or original no…" />
        <TextField select label="Type" value={type} onChange={(e) => { setType(e.target.value); set({ page: 1 }) }} sx={{ width: { xs: '100%', md: 300 }, flexShrink: 0 }}
          slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}>
          <MenuItem value="">All types</MenuItem>
          {list.data?.types.map((t) => <MenuItem key={t.key} value={t.key}>{t.name}</MenuItem>)}
        </TextField>
      </Stack>
      {list.isLoading ? <Loading /> : list.error ? <ErrorBox error={list.error} /> : (
        <Card>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>No.</TableCell><TableCell>Certificate</TableCell><TableCell>Name</TableCell><TableCell>House</TableCell>
                <TableCell>Issued</TableCell><TableCell>Signed by</TableCell><TableCell>Received by</TableCell><TableCell />
              </TableRow>
            </TableHead>
            <TableBody>
              {list.data!.items.map((c) => {
                const printable = canReprint(c)
                return (
                  <TableRow key={c.id} hover className={printable ? 'row-link' : undefined}
                    onClick={() => printable && window.open(`/certificates/${c.id}/print`, '_blank')}>
                    <TableCell>{c.serialNo}{c.originalNo != null && <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>orig. {c.originalNo}</Typography>}</TableCell>
                    <TableCell>{c.certificateType}</TableCell>
                    <TableCell>{c.name}</TableCell>
                    <TableCell>{c.houseName}</TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      {fmtDate(c.issueDate)}
                      {(c.revision ?? 1) > 1 && <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>updated · rev. {c.revision}</Typography>}
                    </TableCell>
                    <TableCell>{c.signedBy}</TableCell>
                    <TableCell>{c.receivedBy}</TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      <DeleteCertificateButton id={c.id} label={`${c.certificateType} No. ${c.serialNo}`} />
                      {c.imported && (
                        <Tooltip title={printable
                          ? 'Issued by the old system and brought across in the import. Reprints show the original certificate number.'
                          : 'Issued by the old system, but the register entry it was issued from was not found in the old data, so it cannot be reprinted. Issue a new certificate from the register entry instead.'}>
                          <Typography variant="caption" color={printable ? 'text.secondary' : 'warning.main'} sx={{ whiteSpace: 'nowrap', cursor: 'help' }}>
                            {printable ? 'From old system' : 'Old system · cannot reprint'}
                          </Typography>
                        </Tooltip>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })}
              {list.data!.items.length === 0 && (
                <TableRow><TableCell colSpan={8}><Typography color="text.secondary" sx={{ py: 2 }}>No certificates found.</Typography></TableCell></TableRow>
              )}
            </TableBody>
          </Table>
          <Pager count={list.data!.total} page={page} size={size} onSize={setSize} onPage={(p) => set({ page: p })} />
        </Card>
      )}
    </>
  )
}
