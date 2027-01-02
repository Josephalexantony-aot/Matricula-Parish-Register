import { useQuery } from '@tanstack/react-query'
import { Box, Typography } from '@mui/material'
import { api } from '../api'

export interface About { version: string | null; showCdmsAdmin: boolean; cdmsAdminText: string; defaultAdminText: string }

/** One small line under the tiles, as wide as its text: who looks after CDMS, and the program's real version
 *  (changed or hidden under Administrator → Settings). */
export function AdminLine() {
  const about = useQuery({ queryKey: ['about'], queryFn: () => api.get<About>('/about') })
  if (!about.data?.showCdmsAdmin) return null
  return (
    <Box className="no-print" sx={{ display: 'flex', justifyContent: 'center', mt: 3, mb: -1 }}>
      {/* a soft band that fades out at both ends: no card, no edges */}
      <Box sx={(t) => ({
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 0.75, px: 4, py: 0.4, width: 'min(100%, 900px)',
        background: `linear-gradient(90deg, transparent, ${t.palette.mode === 'dark' ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.6)'} 30%, ${t.palette.mode === 'dark' ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.6)'} 70%, transparent)`,
      })}>
        <Typography color="text.secondary" sx={{ fontSize: 10.5, whiteSpace: 'pre-wrap' }}>{about.data.cdmsAdminText}</Typography>
        {about.data.version && <Typography color="text.secondary" sx={{ fontSize: 9.5, fontWeight: 700, opacity: 0.8, whiteSpace: 'nowrap' }}>v{about.data.version}</Typography>}
      </Box>
    </Box>
  )
}
