import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Box, Button, Link, Stack, Typography } from '@mui/material'
import { ImagePlus, Trash2, Upload } from 'lucide-react'
import { api } from '../api'

// The photo of the order (e.g. of a family tomb), kept as the record's attachment with this caption.
const CAPTION = 'Order image'
interface Att { id: string; fileName: string; contentType: string; caption: string | null }

const useOrderImages = (module: string, recordId?: string) => useQuery({
  queryKey: ['order-image', module, recordId],
  queryFn: () => api.get<Att[]>(`/attachments?module=${module}&recordId=${recordId}`),
  enabled: !!recordId,
  select: (list) => list.filter((a) => a.caption === CAPTION),
})

/** Saves the chosen photo as the record's order image, replacing the one it had. */
export async function saveOrderImage(module: string, recordId: string, file: File | null, remove: boolean) {
  if (!file && !remove) return
  const old = (await api.get<Att[]>(`/attachments?module=${module}&recordId=${recordId}`)).filter((a) => a.caption === CAPTION)
  if (file) {
    const fd = new FormData()
    fd.append('module', module); fd.append('recordId', recordId); fd.append('caption', CAPTION); fd.append('file', file)
    const res = await fetch('/api/attachments', { method: 'POST', body: fd })
    if (!res.ok) {
      const body = await res.json().catch(() => null) as { errors?: Record<string, string[]> } | null
      throw new Error(body?.errors ? Object.values(body.errors).flat().join(' ') : `The order image could not be saved (${res.status}).`)
    }
  }
  for (const a of old) await fetch(`/api/attachments/${a.id}`, { method: 'DELETE' })
}

/** On the form: choose, replace or remove the order photo (saved with the record). */
export function OrderImageInput({ module, recordId, file, onFile, remove, onRemove }: {
  module: string; recordId?: string; file: File | null; onFile: (f: File | null) => void; remove: boolean; onRemove: (r: boolean) => void
}) {
  const current = useOrderImages(module, recordId).data?.[0]
  const input = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<string | null>(null)
  useEffect(() => {
    if (!file) { setPreview(null); return }
    const u = URL.createObjectURL(file); setPreview(u)
    return () => URL.revokeObjectURL(u)
  }, [file])
  const shown = preview ?? (current && !remove && current.contentType.startsWith('image/') ? `/api/attachments/${current.id}` : null)
  const hasFile = !!file || (!!current && !remove)
  return (
    <Box>
      <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.75 }}>Order image</Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'flex-start' } }}>
        <Box sx={{ width: 180, height: 130, borderRadius: '10px', border: '1px dashed', borderColor: 'divider', display: 'grid', placeItems: 'center', overflow: 'hidden', bgcolor: 'action.hover', flexShrink: 0 }}>
          {shown
            ? <Box component="img" src={shown} alt="Order" sx={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            : hasFile ? <Typography variant="caption" color="text.secondary" sx={{ p: 1, textAlign: 'center' }}>{file?.name ?? current?.fileName}</Typography>
              : <ImagePlus size={28} style={{ opacity: 0.45 }} />}
        </Box>
        <Stack spacing={1}>
          <Typography variant="caption" color="text.secondary">A photo or scan of the order (JPG, PNG or PDF, up to 10 MB). Saved when you save.</Typography>
          <Stack direction="row" spacing={1}>
            <Button size="small" variant="outlined" startIcon={<Upload size={15} />} onClick={() => input.current?.click()}>{hasFile ? 'Replace' : 'Upload photo'}</Button>
            {hasFile && <Button size="small" color="error" startIcon={<Trash2 size={15} />} onClick={() => { onFile(null); onRemove(!!current) }}>Remove</Button>}
          </Stack>
          {current && !remove && !file && <Link href={`/api/attachments/${current.id}`} target="_blank" underline="hover" variant="caption">Open the current image</Link>}
        </Stack>
      </Stack>
      <input ref={input} type="file" accept="image/*,application/pdf" hidden
        onChange={(e) => { const f = e.target.files?.[0] ?? null; if (f) { onFile(f); onRemove(false) } e.target.value = '' }} />
    </Box>
  )
}

/** On the record page: the order photo, if there is one. */
export function OrderImageView({ module, recordId }: { module: string; recordId: string }) {
  const img = useOrderImages(module, recordId).data?.[0]
  const qc = useQueryClient()
  useEffect(() => () => { qc.removeQueries({ queryKey: ['order-image', module, recordId] }) }, [qc, module, recordId])
  return (
    <Box sx={{ mt: 2 }}>
      <Typography variant="overline" color="text.secondary">Order image</Typography>
      {!img
        ? <Typography variant="body2" color="text.secondary">No order image yet. Add it with Edit.</Typography>
        : img.contentType.startsWith('image/')
          ? <Link href={`/api/attachments/${img.id}`} target="_blank"><Box component="img" src={`/api/attachments/${img.id}`} alt="Order" sx={{ display: 'block', maxWidth: 420, maxHeight: 320, borderRadius: '10px', boxShadow: 2 }} /></Link>
          : <Link href={`/api/attachments/${img.id}`} target="_blank" underline="hover">{img.fileName}</Link>}
    </Box>
  )
}
