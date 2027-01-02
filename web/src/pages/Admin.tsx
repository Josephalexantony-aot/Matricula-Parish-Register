import { Pager, usePageSize } from '../components/Pager'
import { useRef, useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert, Box, Button, Card, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, FormControlLabel, LinearProgress, Stack, Switch, Table, TextField, CircularProgress, TableBody, TableCell, TableHead, TableRow, Typography,
} from '@mui/material'
import BackupIcon from '@mui/icons-material/BackupOutlined'
import { api, qs, type Paged } from '../api'
import { ErrorBox, Loading, PageHeader, SearchBox } from '../components/common'
import { ChangeList, type AuditEntry } from '../components/history'
import type { About } from '../components/AdminLine'
import { CertificateHistory } from '../components/CertificateHistory'
import { useDebounced } from '../hooks'
import { fmtDateTime } from '../format'

// ============================================================ Backups
interface BackupRow { name: string; sizeBytes: number; createdAt: string; kind: string }

/** Administrator → Settings: options for the whole installation, behind the administrator password. */
export function AdminSettingsPage() {
  const about = useQuery({ queryKey: ['about'], queryFn: () => api.get<About>('/about') })
  if (about.isLoading) return <Loading />
  if (about.error || !about.data) return <ErrorBox error={about.error} />
  return <AdminSettingsForm about={about.data} />
}

function AdminSettingsForm({ about }: { about: About }) {
  const qc = useQueryClient()
  const [show, setShow] = useState(about.showCdmsAdmin)
  const [text, setText] = useState(about.cdmsAdminText)
  const [saved, setSaved] = useState(false)
  const save = useMutation({
    mutationFn: () => api.put('/admin/settings', { showCdmsAdmin: show, cdmsAdminText: text }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['about'] }); setSaved(true) },
  })
  const changed = show !== about.showCdmsAdmin || text.trim() !== about.cdmsAdminText
  return (
    <>
      <PageHeader title="Settings" subtitle="Options for this installation (administrator only)." />
      <Card sx={{ p: 2.5, maxWidth: 720 }}>
        <Stack spacing={2}>
          <Typography variant="overline" color="text.secondary">The CDMS admin line on the Home page</Typography>
          <FormControlLabel control={<Switch checked={show} onChange={(e) => { setShow(e.target.checked); setSaved(false) }} />}
            label={<Typography sx={{ fontWeight: 600 }}>Show it on the Home page</Typography>} />
          <TextField label="Text" value={text} onChange={(e) => { setText(e.target.value); setSaved(false) }} disabled={!show} slotProps={{ htmlInput: { maxLength: 200 } }}
            helperText={`The version (v${about.version ?? 'x.x.x'}) is added at the end by itself. Empty: the usual text.`} />
          <Box>
            <Typography variant="caption" color="text.secondary">Preview</Typography>
            <Box sx={{ mt: 0.5 }}>
              <Card variant="outlined" sx={{ px: 2, py: 0.75, display: 'inline-flex', alignItems: 'center', gap: 1, opacity: show ? 1 : 0.45 }}>
                <Typography variant="body2" color="text.secondary">{text.trim() || about.defaultAdminText}</Typography>
                {about.version && <Typography variant="caption" sx={{ fontWeight: 700, px: 0.9, borderRadius: 999, bgcolor: 'rgba(var(--accent-rgb), 0.12)' }}>v{about.version}</Typography>}
              </Card>
            </Box>
          </Box>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <Button variant="contained" onClick={() => save.mutate()} disabled={!changed || save.isPending}>{save.isPending ? 'Saving…' : 'Save'}</Button>
            <Button onClick={() => { setText(about.defaultAdminText); setSaved(false) }} disabled={text === about.defaultAdminText}>Use the usual text</Button>
            {saved && !changed && <Typography variant="body2" color="success.main">Saved</Typography>}
          </Stack>
          {save.error && <Alert severity="error">{save.error.message}</Alert>}
        </Stack>
      </Card>
    </>
  )
}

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
  const isOld = !!restore?.file?.name.toLowerCase().endsWith('.sl3')

  return (
    <>
      <PageHeader title="Backups" subtitle="A backup is taken automatically every day (the last 30 are kept). Copy backups to a USB drive regularly."
        actions={<>
          <Button variant="outlined" onClick={() => fileInput.current?.click()}>Restore from file (.db or old parish.sl3)…</Button>
          <Button variant="contained" startIcon={create.isPending ? <CircularProgress size={16} color="inherit" /> : <BackupIcon />} onClick={() => create.mutate()} disabled={create.isPending}>{create.isPending ? 'Backing up…' : 'Back up now'}</Button>
        </>} />
      <input ref={fileInput} type="file" accept=".db,.sl3" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) setRestore({ file: f }); e.target.value = '' }} />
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
      <Dialog open={!!restore} onClose={() => !doRestore.isPending && setRestore(null)} maxWidth="sm" fullWidth>
        <DialogTitle>{doRestore.isPending ? 'Restoring…' : 'Restore this backup?'}</DialogTitle>
        <DialogContent>
          {doRestore.isPending ? (
            // the restore can take a while (an old parish.sl3 is imported first): keep the window open and show progress
            <Stack spacing={2} sx={{ alignItems: 'center', py: 3 }}>
              <CircularProgress size={48} />
              <Typography sx={{ fontWeight: 600 }}>
                {isOld ? 'Importing the old system’s database…' : 'Restoring the backup…'}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center' }}>
                {isOld ? 'This can take a minute or two.' : 'This usually takes a few seconds.'} Please don’t close CDMS or turn off the computer.
              </Typography>
              <LinearProgress sx={{ width: '100%', borderRadius: 2 }} />
            </Stack>
          ) : (
            <DialogContentText>
              All current data will be replaced with “{restore?.name ?? restore?.file?.name}”{isOld ? ' (the old system’s records are imported)' : ''}. A backup of the current data is taken first,
              so this can be undone by restoring that backup.
            </DialogContentText>
          )}
          {doRestore.error && <Alert severity="error" sx={{ mt: 2 }}>{doRestore.error.message}</Alert>}
        </DialogContent>
        {!doRestore.isPending && (
          <DialogActions>
            <Button onClick={() => setRestore(null)}>Cancel</Button>
            <Button color="warning" variant="contained" onClick={() => doRestore.mutate()}>Restore</Button>
          </DialogActions>
        )}
      </Dialog>
    </>
  )
}

// ============================================================ Audit log
const ACTION_LABEL: Record<string, string> = { Create: 'Added', Update: 'Changed', Delete: 'Deleted', CertificateDeleted: 'Certificate deleted', BackupDownloaded: 'Backup downloaded' }
const ENTITY_LABEL: Record<string, string> = { CertificateIssue: 'Certificate', Parishioner: 'Member' }

/** A deleted record: everything it held, behind a button (kept in the log, so nothing is lost). */
function DeletedDetails({ entry }: { entry: AuditEntry }) {
  const [open, setOpen] = useState(false)
  const [history, setHistory] = useState(false)
  if (!entry.changes) return null
  let rows: [string, unknown][] = []
  try {
    rows = Object.entries(JSON.parse(entry.changes) as Record<string, unknown>)
      .filter(([k, v]) => v !== null && v !== '' && v !== '0' && !['Id', 'CreatedAt', 'UpdatedAt', 'Snapshot'].includes(k))
  } catch { return null }
  return (
    <>
      <Button size="small" onClick={() => setOpen((o) => !o)} sx={{ py: 0 }}>{open ? 'Hide details' : 'Show what was deleted'}</Button>
      {/* a deleted certificate keeps its update history */}
      {entry.entity === 'CertificateIssue' && entry.entityId && (
        <Button size="small" onClick={() => setHistory(true)} sx={{ py: 0 }}>Update history</Button>
      )}
      {history && entry.entityId && <CertificateHistory id={entry.entityId} title={`${entry.summary ?? 'Certificate'} (deleted)`} onClose={() => setHistory(false)} />}
      {open && (
        <Box component="ul" sx={{ m: 0, pl: 2 }}>
          {rows.map(([k, v]) => <li key={k}><Typography variant="body2" component="span"><b>{k}</b>: {String(v)}</Typography></li>)}
        </Box>
      )}
    </>
  )
}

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
                  <TableCell>{ACTION_LABEL[e.action] ?? e.action}</TableCell>
                  <TableCell>{e.entity ? `${ENTITY_LABEL[e.entity] ?? e.entity}: ` : ''}{e.summary}</TableCell>
                  <TableCell>{e.action === 'Update' && <ChangeList entry={e} />}{e.action === 'Delete' && <DeletedDetails entry={e} />}</TableCell>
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
