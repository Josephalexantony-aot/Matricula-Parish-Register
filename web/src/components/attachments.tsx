import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert, Box, Button, Card, CardContent, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle,
  IconButton, Link, Stack, TextField, Tooltip, Typography,
} from '@mui/material'
import UploadIcon from '@mui/icons-material/UploadFileOutlined'
import DeleteIcon from '@mui/icons-material/DeleteOutlined'
import DownloadIcon from '@mui/icons-material/DownloadOutlined'
import FileIcon from '@mui/icons-material/InsertDriveFileOutlined'
import PdfIcon from '@mui/icons-material/PictureAsPdfOutlined'
import { ApiError, api, qs } from '../api'
import { useAuth } from '../auth'
import { fmtDate } from '../format'

export interface AttachmentInfo {
  id: string
  module: string
  recordId: string
  fileName: string
  contentType: string
  size: number
  caption: string | null
  createdAt: string
  createdBy: string | null
}

const MAX_BYTES = 10 * 1024 * 1024
const ACCEPT = '.jpg,.jpeg,.png,.gif,.webp,.bmp,.tif,.tiff,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.rtf,.txt,.csv'
const BROWSER_IMAGES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/bmp']

const fileUrl = (id: string, download = false) => `/api/attachments/${id}${download ? '?download=true' : ''}`

function fmtSize(n: number) {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}

/** Photos and scanned documents of one record: thumbnails, open/download, upload with caption, delete. */
export function Attachments({ module, recordId }: { module: string; recordId: string }) {
  const { canEdit } = useAuth()
  const qc = useQueryClient()
  const key = ['attachments', module, recordId]
  const list = useQuery({ queryKey: key, queryFn: () => api.get<AttachmentInfo[]>(`/attachments${qs({ module, recordId })}`) })

  const input = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [caption, setCaption] = useState('')
  const [localError, setLocalError] = useState<string | null>(null)
  const [toDelete, setToDelete] = useState<AttachmentInfo | null>(null)

  const upload = useMutation({
    mutationFn: async () => {
      const body = new FormData()
      body.append('module', module)
      body.append('recordId', recordId)
      body.append('caption', caption)
      body.append('file', file!)
      const res = await fetch('/api/attachments', { method: 'POST', body })
      const data = res.headers.get('content-type')?.includes('json') ? await res.json() : null
      if (res.status === 401) window.dispatchEvent(new Event('auth-expired'))
      if (!res.ok) {
        const errors: Record<string, string[]> = data?.errors ?? {}
        throw new ApiError(res.status, Object.values(errors)[0]?.[0] ?? data?.title ?? `Upload failed (${res.status})`, errors)
      }
      return data as AttachmentInfo
    },
    onSuccess: () => {
      setFile(null)
      setCaption('')
      if (input.current) input.current.value = ''
      qc.invalidateQueries({ queryKey: key })
    },
  })

  const del = useMutation({
    mutationFn: (id: string) => api.del(`/attachments/${id}`),
    onSuccess: () => { setToDelete(null); qc.invalidateQueries({ queryKey: key }) },
  })

  const choose = (f: File | null) => {
    setLocalError(null)
    upload.reset()
    if (f && f.size > MAX_BYTES) { setLocalError('The file is larger than 10 MB.'); setFile(null); return }
    setFile(f)
  }

  const items = list.data ?? []

  return (
    <Card sx={{ mt: 3 }}>
      <CardContent>
        <Typography variant="h6" sx={{ mb: 1 }}>Photos &amp; documents</Typography>
        {list.error && <Alert severity="error">{(list.error as Error).message}</Alert>}
        {!list.isLoading && items.length === 0 && !list.error && (
          <Typography color="text.secondary" variant="body2">No photos or documents attached.</Typography>
        )}
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))' }}>
          {items.map((a) => {
            const isImage = BROWSER_IMAGES.includes(a.contentType)
            return (
              <Card key={a.id} variant="outlined">
                <Link href={fileUrl(a.id)} target="_blank" rel="noopener" underline="none" color="inherit">
                  <Box sx={{ height: 130, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'action.hover', overflow: 'hidden' }}>
                    {isImage
                      ? <Box component="img" src={fileUrl(a.id)} alt={a.caption ?? a.fileName} loading="lazy" sx={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                      : a.contentType === 'application/pdf' ? <PdfIcon sx={{ fontSize: 56 }} color="action" /> : <FileIcon sx={{ fontSize: 56 }} color="action" />}
                  </Box>
                </Link>
                <Box sx={{ p: 1 }}>
                  <Typography variant="body2" noWrap title={a.caption ?? a.fileName}>{a.caption ?? a.fileName}</Typography>
                  <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
                    {fmtSize(a.size)} · {fmtDate(a.createdAt)}{a.createdBy && a.createdBy !== 'import' ? ` · ${a.createdBy}` : ''}
                  </Typography>
                  <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
                    <Tooltip title="Download">
                      <IconButton size="small" href={fileUrl(a.id, true)} aria-label={`Download ${a.fileName}`}><DownloadIcon fontSize="small" /></IconButton>
                    </Tooltip>
                    {canEdit && (
                      <Tooltip title="Delete">
                        <IconButton size="small" onClick={() => setToDelete(a)} aria-label={`Delete ${a.fileName}`}><DeleteIcon fontSize="small" /></IconButton>
                      </Tooltip>
                    )}
                  </Stack>
                </Box>
              </Card>
            )
          })}
        </Box>

        {canEdit && (
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mt: 2, alignItems: { sm: 'center' } }}>
            <input ref={input} type="file" accept={ACCEPT} hidden onChange={(e) => choose(e.target.files?.[0] ?? null)} />
            <Button variant="outlined" startIcon={<UploadIcon />} onClick={() => input.current?.click()}>
              {file ? 'Change file' : 'Choose file'}
            </Button>
            {file && <Typography variant="body2" noWrap sx={{ maxWidth: 240 }}>{file.name} ({fmtSize(file.size)})</Typography>}
            <TextField size="small" label="Caption (optional)" value={caption} onChange={(e) => setCaption(e.target.value)}
              slotProps={{ htmlInput: { maxLength: 300 } }} sx={{ flex: 1, minWidth: 180 }} />
            <Button variant="contained" disabled={!file || upload.isPending} onClick={() => upload.mutate()}>
              {upload.isPending ? 'Uploading…' : 'Upload'}
            </Button>
          </Stack>
        )}
        {canEdit && (
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
            Images, PDF and office documents up to 10 MB.
          </Typography>
        )}
        {(localError || upload.error) && <Alert severity="error" sx={{ mt: 1 }}>{localError ?? (upload.error as Error).message}</Alert>}
      </CardContent>

      <Dialog open={!!toDelete} onClose={() => setToDelete(null)}>
        <DialogTitle>Delete this attachment?</DialogTitle>
        <DialogContent>
          <DialogContentText>“{toDelete?.caption ?? toDelete?.fileName}” will be removed permanently.</DialogContentText>
          {del.error && <Alert severity="error" sx={{ mt: 2 }}>{(del.error as Error).message}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setToDelete(null)}>Cancel</Button>
          <Button color="error" variant="contained" disabled={del.isPending} onClick={() => toDelete && del.mutate(toDelete.id)}>Delete</Button>
        </DialogActions>
      </Dialog>
    </Card>
  )
}
