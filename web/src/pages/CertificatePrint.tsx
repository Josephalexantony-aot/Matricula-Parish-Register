import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Alert, Box, Button, Stack } from '@mui/material'
import PrintIcon from '@mui/icons-material/PrintOutlined'
import CloseIcon from '@mui/icons-material/CloseOutlined'
import { api } from '../api'
import { ErrorBox, Loading } from '../components/common'
import { templates, type CertificateBundle } from '../certificates'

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
  if (isLoading) return <Loading />
  if (error || !b) return <Box sx={{ p: 3 }}><ErrorBox error={error} /></Box>

  const c = b.certificate
  const Template = templates[c.typeKey]
  let problem: string | null = null
  if (!Template)
    problem = `“${c.certificateType}” is a certificate type of the old system that has no printed layout in ParishNext. The entry is kept in the certificate list for reference only.`
  else if (!b.source)
    problem = `The ${b.type?.source ? `${b.type.source.replace(/s$/, '')} record` : 'record'} this ${c.certificateType} was issued from could not be found${c.legacyId ? ' (it was not found when the old data was imported, or has since been deleted)' : ' (it may have been deleted)'}. Issue a new certificate from the register entry instead.`

  return (
    <Box className="print-root" sx={{ bgcolor: '#e6e4ea', minHeight: '100vh', py: 3, colorScheme: 'light' }}>
      <Stack className="no-print" direction="row" spacing={1} sx={{ justifyContent: 'center', alignItems: 'center', mb: 2, flexWrap: 'wrap' }}>
        <Button variant="contained" startIcon={<PrintIcon />} onClick={() => window.print()} disabled={!!problem}>Print</Button>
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
        <Template b={b} s={b.source} />
      )}
    </Box>
  )
}
