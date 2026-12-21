import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Box, Button, ButtonBase, Card, Chip, Skeleton, Stack, TextField, Typography } from '@mui/material'
import { ChevronRight, Printer } from 'lucide-react'
import { api, qs } from '../api'
import { ErrorBox, PageHeader } from '../components/common'
import { fmtDate } from '../format'

interface Row { key: string; label: string; value: number; link: string; note?: string | null }
interface RegisterRow extends Row { title: string; total: number; undated: number }
interface Summary { from: string | null; to: string | null; ranged: boolean; people: Row[]; registers: RegisterRow[] }

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** The old system's Reports page: how many families, members and register entries, for all time or a date range. */
export default function ReportsPage() {
  const nav = useNavigate()
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const { data, isLoading, error } = useQuery({
    queryKey: ['report-summary', from, to],
    queryFn: () => api.get<Summary>(`/reports/summary${qs({ from, to })}`),
    placeholderData: keepPreviousData,
  })
  const year = new Date().getFullYear()
  const presets: [string, () => void][] = [
    ['All time', () => { setFrom(''); setTo('') }],
    ['This year', () => { setFrom(`${year}-01-01`); setTo(`${year}-12-31`) }],
    ['Last year', () => { setFrom(`${year - 1}-01-01`); setTo(`${year - 1}-12-31`) }],
    ['This month', () => { const n = new Date(); setFrom(iso(new Date(n.getFullYear(), n.getMonth(), 1))); setTo(iso(new Date(n.getFullYear(), n.getMonth() + 1, 0))) }],
  ]
  const period = data?.ranged ? `${from ? fmtDate(from) : 'the beginning'} to ${to ? fmtDate(to) : 'today'}` : 'all time'

  return (
    <>
      <PageHeader title="Reports" subtitle="Numbers of families, members and register entries. Click a line to open the list."
        actions={<Button variant="outlined" startIcon={<Printer size={18} />} onClick={() => window.print()} disabled={!data}>Print report</Button>} />

      <Card sx={{ p: 2, mb: 3 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} useFlexGap sx={{ alignItems: { md: 'center' } }}>
          <TextField type="date" label="Register entries from" value={from} onChange={(e) => setFrom(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} sx={{ maxWidth: 220 }} />
          <TextField type="date" label="to" value={to} onChange={(e) => setTo(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} sx={{ maxWidth: 220 }} />
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
            {presets.map(([label, fn]) => <Chip key={label} label={label} onClick={fn} variant="outlined" clickable />)}
          </Stack>
        </Stack>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
          The date range applies to the register entries (each counted by its own date: baptism date, marriage date …). Families and members are always the current numbers.
        </Typography>
      </Card>

      {error && <ErrorBox error={error} />}
      <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, alignItems: 'start' }}>
        <Section title="Families & members" rows={data?.people} loading={isLoading} onOpen={nav} />
        <Section title={`Registers — ${period}`} rows={data?.registers} loading={isLoading} onOpen={nav} registers />
      </Box>
      {data && data.registers.some((r) => r.undated > 0) && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
          Some register entries have no date (the old system stored “unknown” as a placeholder). They are counted when no date range is chosen and are listed in grey under each register.
        </Typography>
      )}

      {/* Only this copy is printed: the app itself is hidden while printing. */}
      {data && createPortal(
        <>
          <style>{`.report-print { display: none } @media print { @page { size: A4 portrait; margin: 14mm } #root { display: none !important } html, body { background: #fff !important } .report-print { display: block !important; color: #111; font-family: "Segoe UI", Arial, sans-serif } }`}</style>
          <div className="report-print">
            <h2 style={{ textAlign: 'center', margin: '0 0 2mm' }}>REPORT</h2>
            <div style={{ textAlign: 'center', fontSize: '10pt', color: '#444', marginBottom: '8mm' }}>Register entries: {period} · printed {new Date().toLocaleDateString()}</div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11pt' }}>
              <tbody>
                {[...data.people, ...data.registers].map((r) => (
                  <tr key={r.key}><td style={{ border: '1px solid #666', padding: '2mm 3mm' }}>{r.label}</td><td style={{ border: '1px solid #666', padding: '2mm 3mm', textAlign: 'right', width: '30mm', fontWeight: 700 }}>{r.value.toLocaleString()}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </>,
        document.body,
      )}
    </>
  )
}

function Section({ title, rows, loading, onOpen, registers }: { title: string; rows?: (Row | RegisterRow)[]; loading: boolean; onOpen: (to: string) => void; registers?: boolean }) {
  return (
    <Card sx={{ p: 1.5 }}>
      <Typography sx={{ fontWeight: 700, px: 1.5, pt: 1, pb: 0.5 }}>{title}</Typography>
      {loading && !rows && [0, 1, 2, 3, 4].map((i) => <Skeleton key={i} height={44} sx={{ mx: 1.5 }} />)}
      {rows?.map((r) => {
        const undated = registers ? (r as RegisterRow).undated : 0
        return (
          <ButtonBase key={r.key} onClick={() => onOpen(r.link)} sx={(t) => ({
            display: 'flex', alignItems: 'center', width: '100%', justifyContent: 'flex-start', textAlign: 'left', gap: 1.5, px: 1.5, py: 1.1, borderRadius: '12px',
            '&:hover': { background: t.palette.mode === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.65)' },
          })}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>{r.label}</Typography>
              {(r.note || undated > 0) && (
                <Typography variant="caption" color="text.secondary">
                  {[r.note, undated > 0 ? `${undated.toLocaleString()} without a date` : null].filter(Boolean).join(' · ')}
                </Typography>
              )}
            </Box>
            <Typography sx={{ fontWeight: 800, fontSize: 20, letterSpacing: '-0.02em' }}>{r.value.toLocaleString()}</Typography>
            <ChevronRight size={16} style={{ opacity: 0.45 }} />
          </ButtonBase>
        )
      })}
    </Card>
  )
}
