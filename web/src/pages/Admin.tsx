import { Pager, usePageSize } from '../components/Pager'
import { useRef, useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert, Button, Card, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography,
} from '@mui/material'
import BackupIcon from '@mui/icons-material/BackupOutlined'
import { api, qs, type Paged } from '../api'
import { ErrorBox, Loading, PageHeader, SearchBox } from '../components/common'
import { ChangeList, type AuditEntry } from '../components/history'
import { useDebounced } from '../hooks'
import { fmtDateTime } from '../format'

// ============================================================ Backups
interface BackupRow { name: string; sizeBytes: number; createdAt: string; kind: string }

export function BackupsPage() {
  const qc = useQueryClient()
  const list = useQuery({ queryKey: ['backups'], queryFn: () => api.get<{ folder: string; items: BackupRow[] }>('/backups') })
  const create = useMutation({ mutationFn: () => api.post('/backups', {}), onSuccess: () => qc.invalidateQueries({ queryKey: ['backups'] }) })
  const [restore, setRestore] = useState<{ name?: string; file?: File } | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const doRestore = useMutation({
    mutationFn: async () => {
      if (restore?.file) {
        const fd = new FormData(); fd.append('file', restore.file)
        const res = await fetch('/api/backups/restore-upload', { method: 'POST', body: fd })
        if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error(Object.values(d.errors ?? {}).flat()[0] as string ?? d.title ?? 'Restore failed') }
        return res.json()
      }
      return api.post(`/backups/${restore!.name}/restore`, {})
    },
    onSuccess: () => { qc.clear(); window.location.href = '/' },
  })

  return (
    <>
      <PageHeader title="Backups" subtitle="A backup is taken automatically every day (the last 30 are kept). Copy backups to a USB drive regularly."
        actions={<>
          <Button variant="outlined" onClick={() => fileInput.current?.click()}>Restore from file…</Button>
          <Button variant="contained" startIcon={<BackupIcon />} onClick={() => create.mutate()} disabled={create.isPending}>Back up now</Button>
        </>} />
      <input ref={fileInput} type="file" accept=".db" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) setRestore({ file: f }); e.target.value = '' }} />
      {create.error && <Alert severity="error" sx={{ mb: 2 }}>{create.error.message}</Alert>}
      {list.isLoading ? <Loading /> : list.error ? <ErrorBox error={list.error} /> : (
        <>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>Stored in {list.data!.folder}</Typography>
          <Card>
            <Table size="small">
              <TableHead><TableRow><TableCell>Backup</TableCell><TableCell>Type</TableCell><TableCell>Taken</TableCell><TableCell align="right">Size</TableCell><TableCell /></TableRow></TableHead>
              <TableBody>
                {list.data!.items.map((b) => (
                  <TableRow key={b.name}>
                    <TableCell>{b.name}</TableCell>
                    <TableCell>{b.kind}</TableCell>
                    <TableCell>{fmtDateTime(b.createdAt)}</TableCell>
                    <TableCell align="right">{(b.sizeBytes / 1024 / 1024).toFixed(1)} MB</TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      <Button size="small" href={`/api/backups/${b.name}`}>Download</Button>
                      <Button size="small" color="warning" onClick={() => setRestore({ name: b.name })}>Restore</Button>
                    </TableCell>
                  </TableRow>
                ))}
                {list.data!.items.length === 0 && <TableRow><TableCell colSpan={5}><Typography color="text.secondary" sx={{ py: 2 }}>No backups yet.</Typography></TableCell></TableRow>}
              </TableBody>
            </Table>
          </Card>
        </>
      )}
      <Dialog open={!!restore} onClose={() => setRestore(null)}>
        <DialogTitle>Restore this backup?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            All current data will be replaced with “{restore?.name ?? restore?.file?.name}”. A backup of the current data is taken first,
            so this can be undone by restoring that backup.
          </DialogContentText>
          {doRestore.error && <Alert severity="error" sx={{ mt: 2 }}>{doRestore.error.message}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRestore(null)}>Cancel</Button>
          <Button color="warning" variant="contained" onClick={() => doRestore.mutate()} disabled={doRestore.isPending}>Restore</Button>
        </DialogActions>
      </Dialog>
    </>
  )
}

// ============================================================ Audit log
export function AuditLogPage() {
  const [text, setText] = useState('')
  const q = useDebounced(text)
  const [page, setPage] = useState(1)
  const [size, setSize] = usePageSize('audit')
  const log = useQuery({
    queryKey: ['audit', 'all', q, page, size],
    queryFn: () => api.get<Paged<AuditEntry>>(`/audit${qs({ q, page, pageSize: size })}`),
    placeholderData: keepPreviousData,
  })
  return (
    <>
      <PageHeader title="Activity log" subtitle="Every change to the records, and every use of the administrator pages." />
      <Stack sx={{ mb: 2 }}><SearchBox value={text} onChange={(v) => { setText(v); setPage(1) }} placeholder="Search by name or record type…" /></Stack>
      {log.isLoading ? <Loading /> : log.error ? <ErrorBox error={log.error} /> : (
        <Card>
          <Table size="small">
            <TableHead><TableRow><TableCell>When</TableCell><TableCell>By</TableCell><TableCell>Action</TableCell><TableCell>Record</TableCell><TableCell>Details</TableCell></TableRow></TableHead>
            <TableBody>
              {log.data!.items.map((e) => (
                <TableRow key={e.id} sx={{ verticalAlign: 'top' }}>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{fmtDateTime(e.at)}</TableCell>
                  <TableCell>{e.userName ?? '—'}</TableCell>
                  <TableCell>{e.action}</TableCell>
                  <TableCell>{e.entity ? `${e.entity}: ` : ''}{e.summary}</TableCell>
                  <TableCell>{e.action === 'Update' && <ChangeList entry={e} />}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pager count={log.data!.total} page={page} size={size} onSize={setSize} onPage={setPage} />
        </Card>
      )}
    </>
  )
}
