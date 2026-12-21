import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Alert, Box, Button, CircularProgress, Snackbar, Stack } from '@mui/material'
import PrintIcon from '@mui/icons-material/PrintOutlined'
import CloseIcon from '@mui/icons-material/CloseOutlined'
import PdfIcon from '@mui/icons-material/PictureAsPdfOutlined'
import ShareIcon from '@mui/icons-material/ShareOutlined'
import PhoneIcon from '@mui/icons-material/SmartphoneOutlined'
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
export default function CertificatePrint() {
  const { id } = useParams()
  const { data: b, isLoading, error } = useQuery({
    queryKey: ['certificate', id],
    queryFn: () => api.get<CertificateBundle>(`/certificates/${id}`),
  })
  const { canEdit } = useAuth()
  const [phoneOpen, setPhoneOpen] = useState(false)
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
    problem = `“${c.certificateType}” is a certificate type of the old system that has no printed layout in Matricula. The entry is kept in the certificate list for reference only.`
  else if (!b.source)
    problem = `The ${b.type?.source ? `${b.type.source.replace(/s$/, '')} record` : 'record'} this ${c.certificateType} was issued from could not be found${c.legacyId ? ' (it was not found when the old data was imported, or has since been deleted)' : ' (it may have been deleted)'}. Issue a new certificate from the register entry instead.`

  return (
    <Box className="print-root" sx={{ bgcolor: '#e6e4ea', minHeight: '100vh', py: 3, colorScheme: 'light' }}>
      <Stack className="no-print" direction="row" spacing={1} sx={{ justifyContent: 'center', alignItems: 'center', mb: 2, flexWrap: 'wrap' }}>
        <Button variant="contained" startIcon={<PrintIcon />} onClick={() => window.print()} disabled={!!problem}>Print</Button>
        <Button variant="outlined" sx={{ bgcolor: '#fff' }} startIcon={busy === 'save' ? <CircularProgress size={16} /> : <PdfIcon />} onClick={() => makePdf('save')} disabled={!!problem || busy !== null}>Save PDF</Button>
        {canEdit && (
          <Button variant="outlined" sx={{ bgcolor: '#fff' }} startIcon={<PhoneIcon />} onClick={() => setPhoneOpen(true)} disabled={!!problem || busy !== null}>Send to phone</Button>
        )}
        {canShareFiles() && (
          <Button variant="outlined" sx={{ bgcolor: '#fff' }} startIcon={busy === 'share' ? <CircularProgress size={16} /> : <ShareIcon />} onClick={() => makePdf('share')} disabled={!!problem || busy !== null}>Share…</Button>
        )}
        <Button variant="outlined" startIcon={<CloseIcon />} onClick={() => window.close()} sx={{ bgcolor: '#fff' }}>Close</Button>
      </Stack>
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
        <div ref={sheetRef}><Template b={b} s={b.source} /></div>
      )}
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
