import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Alert, Box, Button, Card, IconButton, MenuItem, Stack, TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from '@mui/material'
import { ChevronDown, ChevronUp, MousePointerClick, ZoomIn, ZoomOut } from 'lucide-react'
import { api, qs } from '../api'
import { templates, type CertificateBundle } from '../certificates'
import { HideEmptyRows } from '../certificates/layout'
import { ErrorBoundary } from './ErrorBoundary'
import { Loading } from './common'
import { sheetBackdrop } from './RegisterEditor'
import type { ModuleDef, RecordData } from '../meta'

/**
 * A register entry shown as its certificate (as it prints: only the lines that have a value), instead of a list of fields.
 * Clicking the certificate opens the entry to edit; "All details" opens the list of every field below it.
 */
export function RegisterSheetView({ m, r, details }: { m: ModuleDef; r: RecordData; details: ReactNode }) {
  const nav = useNavigate()
  const [typeKey, setTypeKey] = useState(m.certificates[0].key)
  const type = m.certificates.find((t) => t.key === typeKey) ?? m.certificates[0]
  const [party, setParty] = useState<string | null>(type.parties?.[0] ?? null)
  const [zoom, setZoom] = useState(0.8)
  const [showDetails, setShowDetails] = useState(false)
  const bundle = useQuery({
    queryKey: ['register-view', m.key, r.id, type.key, party],
    queryFn: () => api.get<CertificateBundle>(`/certificates/preview${qs({ type: type.key, recordId: r.id, party: party ?? undefined })}`),
  })
  const Template = templates[type.key]
  const b = bundle.data
  return (
    <>
      <Card sx={{ overflow: 'hidden', ...sheetBackdrop }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', px: 2, py: 1, flexWrap: 'wrap', rowGap: 1, bgcolor: 'rgba(255,255,255,0.55)', backdropFilter: 'blur(10px)', borderBottom: '1px solid rgba(var(--accent-rgb),0.18)', '.dark &': { bgcolor: 'rgba(15,23,42,0.6)' } }}>
          {m.certificates.length > 1
            ? (
              <TextField select size="small" label="Certificate" value={type.key} sx={{ minWidth: 260 }}
                onChange={(e) => { const t = m.certificates.find((x) => x.key === e.target.value)!; setTypeKey(t.key); setParty(t.parties?.[0] ?? null) }}>
                {m.certificates.map((t) => <MenuItem key={t.key} value={t.key}>{t.name}</MenuItem>)}
              </TextField>
            )
            : <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{type.name}</Typography>}
          {type.parties && (
            <ToggleButtonGroup size="small" exclusive value={party} onChange={(_, v) => v && setParty(v)}>
              {type.parties.map((p) => <ToggleButton key={p} value={p} sx={{ px: 1.5 }}>{p}</ToggleButton>)}
            </ToggleButtonGroup>
          )}
          <Box sx={{ flex: 1 }} />
          {m.canEdit && (
            <Typography variant="caption" sx={{ color: 'text.secondary', display: { xs: 'none', lg: 'flex' }, alignItems: 'center', gap: 0.5 }}>
              <MousePointerClick size={14} /> Click the certificate to edit the entry
            </Typography>
          )}
          <Tooltip title="Smaller"><IconButton size="small" onClick={() => setZoom((z) => Math.max(0.45, +(z - 0.1).toFixed(2)))}><ZoomOut size={17} /></IconButton></Tooltip>
          <Typography variant="caption" sx={{ minWidth: 34, textAlign: 'center' }}>{Math.round(zoom * 100)}%</Typography>
          <Tooltip title="Larger"><IconButton size="small" onClick={() => setZoom((z) => Math.min(1.3, +(z + 0.1).toFixed(2)))}><ZoomIn size={17} /></IconButton></Tooltip>
        </Stack>
        <Box sx={{ py: 3, overflowX: 'auto' }}>
          {bundle.isLoading ? <Loading />
            : bundle.error || !b ? <Box sx={{ p: 3 }}><Alert severity="warning">The certificate could not be prepared ({bundle.error?.message ?? 'unknown error'}).</Alert></Box>
              : !Template || !b.source ? <Box sx={{ p: 3 }}><Alert severity="info">This certificate has no printed layout.</Alert></Box>
                : (
                  <Box onClick={() => m.canEdit && nav(`/m/${m.key}/${r.id}/edit?cert=${type.key}${party ? `&party=${party}` : ''}`)} sx={{
                    zoom, width: 'fit-content', mx: 'auto', bgcolor: '#fff', colorScheme: 'light', borderRadius: '2px', cursor: m.canEdit ? 'pointer' : 'default',
                    boxShadow: '0 1px 2px rgba(0,0,0,0.08), 0 18px 50px -14px rgba(var(--accent-rgb),0.45)',
                  }}>
                    <ErrorBoundary what="The certificate" compact>
                      <HideEmptyRows.Provider value><Template b={b} s={b.source} /></HideEmptyRows.Provider>
                    </ErrorBoundary>
                  </Box>
                )}
        </Box>
      </Card>
      <Button sx={{ mt: 1.5 }} onClick={() => setShowDetails((x) => !x)} startIcon={showDetails ? <ChevronUp size={16} /> : <ChevronDown size={16} />}>
        {showDetails ? 'Hide all details' : 'All details'}
      </Button>
      {showDetails && <Box sx={{ mt: 1 }}>{details}</Box>}
    </>
  )
}
