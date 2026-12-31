import { ErrorBoundary } from '../components/ErrorBoundary'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { HideEmptyRows } from '../certificates/layout'
import { Alert, Box, Button, CircularProgress, Snackbar, Stack, Typography } from '@mui/material'
import { ArrowLeft, FileDown, History, Printer, Share2, Smartphone } from 'lucide-react'
import { CertificateHistory } from '../components/CertificateHistory'
import { fmtDateTime } from '../format'
import { useAuth } from '../auth'
import { SendToPhoneDialog } from '../components/SendToPhone'
import { api } from '../api'
import { ErrorBox, Loading } from '../components/common'
import { templates, type CertificateBundle } from '../certificates'
import { canShareFiles, certificateToPdf, pdfFileName, savePdf, sharePdf } from '../certificates/pdf'

/**
 * Printable certificate (route /certificates/:id/print). One layout per certificate type in web/src/certificates/;
 * rendered as HTML and printed by the browser on A4, so Malayalam text is shaped correctly.
 */
/** The toolbar's secondary buttons. */
const toolBtn = { borderRadius: '10px', fontWeight: 600, color: '#0f2347', borderColor: 'rgba(15,35,80,0.25)', bgcolor: '#fff', '&:hover': { borderColor: '#0f2347', bgcolor: '#f4f7fc' } }

export default function CertificatePrint() {
  const { id } = useParams()
  const nav = useNavigate()
  const [sp] = useSearchParams()
  // Back: to where the certificate was issued from; a window opened on its own closes; otherwise the Certificate Center
  const goBack = () => {
    const back = sp.get('back')
    if (back && back.startsWith('/')) nav(back)
    else if (window.opener) window.close()
    else nav('/certificates')
  }
  const { data: b, isLoading, error } = useQuery({
    queryKey: ['certificate', id],
    queryFn: () => api.get<CertificateBundle>(`/certificates/${id}`),
  })
  const { canEdit } = useAuth()
  const [phoneOpen, setPhoneOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const sheetRef = useRef<HTMLDivElement>(null)
  const [busy, setBusy] = useState<'save' | 'share' | null>(null)
  const [note, setNote] = useState<{ severity: 'success' | 'error'; text: string } | null>(null)
  const fileName = b ? pdfFileName(b.certificate.certificateType, b.certificate.legacyId ?? b.certificate.serialNo, b.certificate.name) : 'certificate.pdf'
  // Browsers offer the page title as the file name when "Save as PDF" is chosen in the print dialog.
  useEffect(() => { if (b) document.title = fileName.replace(/\.pdf$/, '') }, [b, fileName])

  async function makePdf(mode: 'save' | 'share') {
    const sheet = sheetRef.current?.querySelector<HTMLElement>('.certificate-sheet')
    if (!sheet || !b) return
    setBusy(mode); setNote(null)
    try {
      const blob = await certificateToPdf(sheet)
      if (mode === 'share') {
        try {
          if (await sharePdf(blob, fileName, b.certificate.certificateType)) setNote({ severity: 'success', text: 'Shared.' })
        } catch {
          savePdf(blob, fileName)
          setNote({ severity: 'success', text: `Sharing was not allowed here, so the PDF was saved instead: ${fileName}. Attach it in WhatsApp from your Downloads folder.` })
        }
      } else {
        savePdf(blob, fileName)
        setNote({ severity: 'success', text: `Saved ${fileName} in your Downloads folder. Attach it in WhatsApp Web or WhatsApp Desktop.` })
      }
    } catch {
      setNote({ severity: 'error', text: 'The PDF could not be made. Use Print and choose "Save as PDF" instead.' })
    } finally { setBusy(null) }
  }

  if (isLoading) return <Loading />
  if (error || !b) return <Box sx={{ p: 3 }}><ErrorBox error={error} /></Box>

  const c = b.certificate
  const Template = templates[c.typeKey]
  let problem: string | null = null
  if (!Template)
    problem = `“${c.certificateType}” is a certificate type of the old system that has no printed layout in CDMS. The entry is kept in the certificate list for reference only.`
  else if (!b.source)
    problem = `The ${b.type?.source ? `${b.type.source.replace(/s$/, '')} record` : 'record'} this ${c.certificateType} was issued from could not be found${c.legacyId ? ' (it was not found when the old data was imported, or has since been deleted)' : ' (it may have been deleted)'}. Issue a new certificate from the register entry instead.`

  return (
    <Box className="print-root" sx={{ bgcolor: '#e9edf3', minHeight: '100vh', pb: 3, colorScheme: 'light' }}>
      {/* toolbar: back and what this is on the left; the actions on the right (never printed) */}
      <Box className="no-print" sx={{
        position: 'sticky', top: 0, zIndex: 5, mb: 3, px: { xs: 1.5, md: 3 }, py: 1.25,
        display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap',
        bgcolor: 'rgba(255,255,255,0.92)', backdropFilter: 'blur(10px)', borderBottom: '1px solid rgba(15,35,80,0.10)',
        boxShadow: '0 6px 20px -14px rgba(15,35,80,0.45)',
      }}>
        <Button onClick={goBack} startIcon={<ArrowLeft size={17} />} sx={{ color: '#0f2347', fontWeight: 700, borderRadius: '10px' }}>Back</Button>
        <Box sx={{ minWidth: 0, flex: 1, overflow: 'hidden' }}>
          <Typography noWrap sx={{ fontWeight: 800, color: '#0f2347', lineHeight: 1.2 }}>{c.certificateType}</Typography>
          <Typography noWrap variant="caption" sx={{ color: '#5d6782' }}>
            No. {c.legacyId ?? c.serialNo} · {c.name}
            {(c.revision ?? 1) > 1 && <> · <b>Revision {c.revision}</b>{c.updatedAt ? `, updated ${fmtDateTime(c.updatedAt)}` : ''}</>}
          </Typography>
        </Box>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }} useFlexGap>
          <Button variant="outlined" sx={toolBtn} startIcon={<History size={16} />} onClick={() => setHistoryOpen(true)}>History</Button>
          {canEdit && (
            <Button variant="outlined" sx={toolBtn} startIcon={<Smartphone size={16} />} onClick={() => setPhoneOpen(true)} disabled={!!problem || busy !== null}>Send to phone</Button>
          )}
          {canShareFiles() && (
            <Button variant="outlined" sx={toolBtn} startIcon={busy === 'share' ? <CircularProgress size={15} /> : <Share2 size={16} />} onClick={() => makePdf('share')} disabled={!!problem || busy !== null}>Share</Button>
          )}
          <Button variant="outlined" sx={toolBtn} startIcon={busy === 'save' ? <CircularProgress size={15} /> : <FileDown size={16} />} onClick={() => makePdf('save')} disabled={!!problem || busy !== null}>Save PDF</Button>
          <Button variant="contained" startIcon={<Printer size={16} />} onClick={() => window.print()} disabled={!!problem}
            sx={{ borderRadius: '10px', fontWeight: 700, px: 2.5, boxShadow: '0 8px 18px -10px rgba(28,126,214,0.8)' }}>Print</Button>
        </Stack>
      </Box>
      {c.legacyId != null && (
        <Alert className="no-print" severity="info" sx={{ maxWidth: '210mm', mx: 'auto', mb: 2 }}>
          Reprint of certificate No. {c.legacyId} originally issued by the old system.
        </Alert>
      )}
      {problem || !Template || !b.source ? (
        <Alert className="no-print" severity="warning" sx={{ maxWidth: '210mm', mx: 'auto' }}>
          Certificate No. {c.serialNo} ({c.name}) cannot be printed. {problem}
        </Alert>
      ) : (
        <div ref={sheetRef}><ErrorBoundary what="The certificate" compact><HideEmptyRows.Provider value><Template b={b} s={b.source} /></HideEmptyRows.Provider></ErrorBoundary></div>
      )}
      {historyOpen && <CertificateHistory id={c.id} title={`${c.certificateType} · No. ${c.legacyId ?? c.serialNo} · ${c.name}`} onClose={() => setHistoryOpen(false)} />}
      {phoneOpen && b && (
        <SendToPhoneDialog fileName={fileName} onClose={() => setPhoneOpen(false)}
          makePdf={() => { const sheet = sheetRef.current?.querySelector<HTMLElement>('.certificate-sheet'); if (!sheet) throw new Error('The certificate is not ready.'); return certificateToPdf(sheet) }} />
      )}
      <Snackbar open={!!note} autoHideDuration={9000} onClose={() => setNote(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }} className="no-print">
        {note ? <Alert severity={note.severity} onClose={() => setNote(null)} sx={{ maxWidth: 560 }}>{note.text}</Alert> : undefined}
      </Snackbar>
    </Box>
  )
}
