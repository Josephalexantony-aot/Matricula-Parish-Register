import { createPortal } from 'react-dom'
import { Link as RouterLink, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Alert, Box, Button, Stack, Typography } from '@mui/material'
import { ArrowLeft, Printer } from 'lucide-react'
import { api, type Settings } from '../api'
import { ErrorBox, Loading } from '../components/common'
import { fmtDateOf } from '../format'
import { PreviewNote, previewOf, usePrinting } from '../components/printing'

interface Item { title: string; detail: string | null; link: string }
interface Group { key: string; title: string; why: string; area: string; count: number; items: Item[] }

/**
 * One kind of Needs attention, printed as a work list: every member or family of that kind (not just the first 300 shown on
 * the page), with what needs doing, and a blank column to tick off or note what was done.
 */
export default function AttentionPrint() {
  const printing = usePrinting()
  const [sp] = useSearchParams()
  const key = sp.get('group') ?? ''
  const settings = useQuery({ queryKey: ['settings'], queryFn: () => api.get<Settings>('/settings') })
  const q = useQuery({
    queryKey: ['attention', 'print', key],
    queryFn: () => api.get<{ groups: Group[]; asOf: string }>(`/attention?group=${encodeURIComponent(key)}&all=true`),
    staleTime: 0,
  })
  if (q.isLoading) return <Loading />
  if (q.error || !q.data) return <ErrorBox error={q.error} />
  const g = q.data.groups[0]
  const parish = settings.data
  const cell = { border: '1px solid #555', padding: '1.2mm 2mm', fontSize: '10pt', verticalAlign: 'top' as const }

  const sheetOf = (list: NonNullable<typeof g>['items']) => g && (
    <div>
      <div style={{ textAlign: 'center', marginBottom: '4mm' }}>
        {(parish?.churchName || parish?.parishName) && (
          <div style={{ fontSize: '13pt', fontWeight: 700 }}>{parish.churchName || parish.parishName}{parish.place ? `, ${parish.place}` : ''}</div>
        )}
        <div style={{ fontSize: '12pt', fontWeight: 700, marginTop: '1mm' }}>Needs attention: {g.title}</div>
        <div style={{ fontSize: '9pt', color: '#444', marginTop: '0.5mm' }}>{g.why} · {g.count.toLocaleString()} in all · {fmtDateOf(new Date())}</div>
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ background: '#eef1f6' }}>
            <th style={{ ...cell, width: '10mm' }}>No.</th>
            <th style={{ ...cell, textAlign: 'left' }}>Member / family</th>
            <th style={{ ...cell, textAlign: 'left' }}>Details</th>
            <th style={{ ...cell, width: '45mm', textAlign: 'left' }}>Done / note</th>
          </tr>
        </thead>
        <tbody>
          {list.map((i, n) => (
            <tr key={n} style={{ breakInside: 'avoid' }}>
              <td style={{ ...cell, textAlign: 'center' }}>{n + 1}</td>
              <td style={{ ...cell, fontWeight: 600 }}>{i.title}</td>
              <td style={cell}>{i.detail ?? ''}</td>
              <td style={cell} />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )

  return (
    <>
      <Stack direction="row" spacing={1} sx={{ mb: 2, alignItems: 'center', flexWrap: 'wrap' }}>
        <Button component={RouterLink} to="/attention" startIcon={<ArrowLeft size={17} />}>Back to Needs attention</Button>
        <Box sx={{ flex: 1 }} />
        <Button variant="contained" startIcon={<Printer size={17} />} onClick={() => window.print()} disabled={!g}>Print</Button>
      </Stack>
      {!g ? <Alert severity="success">Nothing of this kind needs attention any more.</Alert> : (
        <>
          <Typography variant="h5" sx={{ fontWeight: 800, mb: 0.5 }}>{g.title}</Typography>
          <Typography color="text.secondary" sx={{ mb: 2 }}>{g.count.toLocaleString()} to print · {g.why}</Typography>
          <Box sx={{ overflowX: 'auto', pb: 2 }}>
            <Box sx={{ width: '210mm', mx: 'auto', bgcolor: '#fff', color: '#111', boxShadow: 3, borderRadius: 1, p: '12mm' }}>{sheetOf(previewOf(g!.items))}<PreviewNote total={g!.items.length} /></Box>
          </Box>
          {printing && createPortal(
            <>
              <style>{`
                .attention-print { display: none; }
                @media print {
                  @page { size: A4 portrait; margin: 12mm; }
                  #root { display: none !important; }
                  .attention-print { display: block !important; color: #111; background: #fff; }
                  html, body { background: #fff !important; }
                }
              `}</style>
              <div className="attention-print">{sheetOf(g!.items)}</div>
            </>,
            document.body,
          )}
        </>
      )}
    </>
  )
}
