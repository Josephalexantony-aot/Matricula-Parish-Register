import { useEffect, useRef, useState } from 'react'
import { Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography } from '@mui/material'
import CheckCircleIcon from '@mui/icons-material/CheckCircleOutlined'

interface Address { ip: string; name: string; virtualAdapter: boolean; hasGateway: boolean }
interface Share { token: string; path: string; scheme: string; port: number; expiresInSeconds: number; lanEnabled: boolean; addresses: Address[] }
type Phase = 'preparing' | 'ready' | 'downloaded' | 'expired' | 'blocked' | 'error'

/**
 * "Send to phone": shows a QR code. A phone on the same Wi-Fi scans it and downloads the PDF straight from this PC
 * (no internet, no WhatsApp). The file is held in the server's memory for 10 minutes and for one download.
 */
export function SendToPhoneDialog({ makePdf, fileName, onClose }: { makePdf: () => Promise<Blob>; fileName: string; onClose: () => void }) {
  const [phase, setPhase] = useState<Phase>('preparing')
  const [message, setMessage] = useState('')
  const [share, setShare] = useState<Share | null>(null)
  const [ip, setIp] = useState('')
  const [qr, setQr] = useState('')
  const [left, setLeft] = useState(0)
  const token = useRef<string | null>(null)
  const done = useRef(false)

  // 1. make the PDF and hand it to the server
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const blob = await makePdf()
        const res = await fetch(`/api/phone-share?fileName=${encodeURIComponent(fileName)}`, { method: 'POST', headers: { 'Content-Type': 'application/pdf' }, body: blob })
        if (!res.ok) throw new Error((await res.json().catch(() => null))?.detail ?? 'The file could not be prepared.')
        const s = (await res.json()) as Share
        token.current = s.token
        if (cancelled) return
        if (!s.lanEnabled) { setPhase('blocked'); setMessage('This PC is not open to other devices on the office network, so a phone cannot reach it.'); remove(s.token); return }
        if (s.addresses.length === 0) { setPhase('blocked'); setMessage('No office or Wi-Fi network was found on this PC. Connect it to the parish Wi-Fi and try again.'); remove(s.token); return }
        setShare(s); setLeft(s.expiresInSeconds); setIp((s.addresses.find((a) => !a.virtualAdapter) ?? s.addresses[0]).ip); setPhase('ready')
      } catch (e) {
        if (!cancelled) { setPhase('error'); setMessage(e instanceof Error ? e.message : 'The file could not be prepared.') }
      }
    })()
    return () => { cancelled = true }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const url = share && ip ? `${share.scheme}://${ip}${share.port === 80 || share.port === 443 ? '' : `:${share.port}`}${share.path}` : ''

  // 2. draw the QR code
  useEffect(() => {
    if (!url) { setQr(''); return }
    let on = true
    import('qrcode').then((q) => q.toDataURL(url, { width: 300, margin: 2, errorCorrectionLevel: 'M' })).then((d) => { if (on) setQr(d) })
    return () => { on = false }
  }, [url])

  // 3. count down and watch for the phone's download
  useEffect(() => {
    if (phase !== 'ready' || !share) return
    const tick = setInterval(() => setLeft((x) => Math.max(0, x - 1)), 1000)
    const poll = setInterval(async () => {
      try {
        const r = await fetch(`/api/phone-share/${share.token}/status`)
        const { status } = (await r.json()) as { status: string }
        if (status === 'downloaded') { done.current = true; setPhase('downloaded') }
        else if (status === 'expired') setPhase('expired')
      } catch { /* try again on the next tick */ }
    }, 2000)
    return () => { clearInterval(tick); clearInterval(poll) }
  }, [phase, share])
  useEffect(() => { if (phase === 'ready' && left === 0) setPhase('expired') }, [left, phase])

  function remove(t: string) { fetch(`/api/phone-share/${t}`, { method: 'DELETE' }).catch(() => undefined) }
  function close() { if (token.current && !done.current) remove(token.current); onClose() }

  const mm = Math.floor(left / 60), ss = String(left % 60).padStart(2, '0')

  return (
    <Dialog open onClose={close} maxWidth="xs" fullWidth>
      <DialogTitle>Send to phone</DialogTitle>
      <DialogContent>
        {phase === 'preparing' && (
          <Stack spacing={2} sx={{ alignItems: 'center', py: 4 }}>
            <CircularProgress /><Typography color="text.secondary">Preparing the certificate…</Typography>
          </Stack>
        )}
        {phase === 'ready' && share && (
          <Stack spacing={1.5} sx={{ alignItems: 'center' }}>
            <Typography sx={{ textAlign: 'center' }}>Open the phone's <b>camera</b> and point it at this code.</Typography>
            <Box sx={{ p: 1, bgcolor: '#fff', borderRadius: 3, boxShadow: '0 6px 24px -10px rgba(0,0,0,0.4)', width: 300, height: 300, display: 'grid', placeItems: 'center' }}>
              {qr ? <img src={qr} alt="QR code to download the certificate" width={284} height={284} /> : <CircularProgress size={28} />}
            </Box>
            <Typography variant="body2" color="text.secondary">Valid for {mm}:{ss}</Typography>
            {share.addresses.length > 1 && (
              <TextField select size="small" fullWidth label="Network the phone is on" value={ip} onChange={(e) => setIp(e.target.value)}>
                {share.addresses.map((a) => (
                  <MenuItem key={a.ip} value={a.ip}>{a.ip} · {a.name}{a.virtualAdapter ? ' (virtual, probably not Wi-Fi)' : ''}</MenuItem>
                ))}
              </TextField>
            )}
            <Typography variant="caption" color="text.secondary" sx={{ wordBreak: 'break-all', textAlign: 'center' }}>Or type: {url}</Typography>
            <Alert severity="info" sx={{ width: '100%' }}>
              The phone must be on the <b>same Wi-Fi</b> as this PC. The link works for one download, then the file is removed from this PC. The connection is not encrypted, so use the parish's own Wi-Fi, not a public one.
            </Alert>
            <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center' }}>
              Phone keeps loading and nothing downloads? Check it is on the same Wi-Fi (not mobile data), and that this PC's Wi-Fi is set to
              <b> Private</b> in Windows (<i>Settings → Network &amp; internet → Wi-Fi → the network → Private network</i>): Windows blocks phones on a <i>Public</i> network.
            </Typography>
          </Stack>
        )}
        {phase === 'downloaded' && (
          <Stack spacing={1.5} sx={{ alignItems: 'center', py: 3 }}>
            <CheckCircleIcon color="success" sx={{ fontSize: 64 }} />
            <Typography variant="h6">Downloaded to the phone</Typography>
            <Typography color="text.secondary" sx={{ textAlign: 'center' }}>The file has been removed from this PC's waiting area. To send it again, press Send to phone.</Typography>
          </Stack>
        )}
        {phase === 'expired' && <Alert severity="warning">The link has expired. Close this window and press Send to phone again.</Alert>}
        {phase === 'blocked' && (
          <Alert severity="warning">
            {message}
            <Box component="span" sx={{ display: 'block', mt: 1 }}>
              To turn this on, run the Matricula setup again and tick <b>"Let other computers in the parish office use it"</b>. Until then, use <b>Save PDF</b> or <b>Share…</b>.
            </Box>
          </Alert>
        )}
        {phase === 'error' && <Alert severity="error">{message || 'The file could not be prepared.'} Use Save PDF instead.</Alert>}
      </DialogContent>
      <DialogActions><Button onClick={close}>{phase === 'ready' ? 'Cancel' : 'Close'}</Button></DialogActions>
    </Dialog>
  )
}
