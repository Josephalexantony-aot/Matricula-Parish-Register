import { useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Box, ButtonBase, Card, Collapse, Skeleton, Typography } from '@mui/material'
import { ChevronDown, ClipboardCheck } from 'lucide-react'
import { api } from '../api'
import { IconBadge, SectionTitle } from './ui'

interface Field { key: string; label: string; rule: string; filled: number; applicable: number; missing: number; percent: number }
interface Section { key: string; label: string; note: string; filled: number; applicable: number; missing: number; percent: number; fields: Field[] }
interface Completeness { percent: number; sections: Section[] }

const LINKS: Record<string, string> = { members: '/parishioners', families: '/families', parish: '/settings' }

/** Calm colour by level (no alarm red: a parish rarely reaches 100% and the number is for guidance). */
function tone(p: number) { return p >= 90 ? '#2f9e6e' : p >= 70 ? '#3b82c4' : p >= 50 ? '#d99a2b' : '#d9694a' }

function Ring({ percent, size = 176 }: { percent: number; size?: number }) {
  const R = 70, C = 2 * Math.PI * R, color = tone(percent)
  return (
    <svg viewBox="0 0 180 180" width={size} height={size} role="img" aria-label={`${percent}% of the important information is filled in`} style={{ display: 'block' }}>
      <defs>
        <linearGradient id="comp-ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={color} stopOpacity="0.75" /><stop offset="1" stopColor={color} /></linearGradient>
      </defs>
      <circle cx="90" cy="90" r={R} fill="none" stroke="currentColor" strokeOpacity="0.09" strokeWidth="14" />
      <circle cx="90" cy="90" r={R} fill="none" stroke="url(#comp-ring)" strokeWidth="14" strokeLinecap="round"
        strokeDasharray={`${(Math.min(100, percent) / 100) * C} ${C}`} transform="rotate(-90 90 90)" style={{ transition: 'stroke-dasharray 0.9s ease' }} />
      <text x="90" y="92" textAnchor="middle" fontSize="38" fontWeight="800" fill="currentColor">{Math.round(percent)}<tspan fontSize="20" fontWeight="700">%</tspan></text>
      <text x="90" y="114" textAnchor="middle" fontSize="11" fill="currentColor" opacity="0.65">complete</text>
    </svg>
  )
}

function Bar({ percent }: { percent: number }) {
  return (
    <Box sx={{ height: 7, borderRadius: 4, bgcolor: 'action.hover', overflow: 'hidden' }}>
      <Box sx={{ height: '100%', width: `${Math.min(100, percent)}%`, borderRadius: 4, background: tone(percent), transition: 'width 0.9s ease' }} />
    </Box>
  )
}

export function CompletenessCard() {
  const { data, isLoading } = useQuery({ queryKey: ['completeness'], queryFn: () => api.get<Completeness>('/completeness') })
  const [open, setOpen] = useState<string | null>(null)
  return (
    <Card sx={{ p: 2.5, mt: 2.5 }}>
      <SectionTitle action={<IconBadge icon={ClipboardCheck} accent="teal" size={32} />}>Record completeness</SectionTitle>
      <Typography variant="caption" color="text.secondary">How much of the important information is filled in. It reaches 100% when none is missing.</Typography>
      <Box sx={{ mt: 2, display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', md: '220px 1fr' }, alignItems: 'center' }}>
        <Box sx={{ display: 'grid', justifyItems: 'center', gap: 0.5 }}>
          {isLoading || !data ? <Skeleton variant="circular" width={176} height={176} /> : <Ring percent={data.percent} />}
          {data && <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center' }}>Average of the three areas</Typography>}
        </Box>
        <Box sx={{ display: 'grid', gap: 1.5 }}>
          {isLoading && [0, 1, 2].map((i) => <Skeleton key={i} height={46} />)}
          {data?.sections.map((s) => {
            const isOpen = open === s.key
            return (
              <Box key={s.key}>
                <ButtonBase onClick={() => setOpen(isOpen ? null : s.key)} aria-expanded={isOpen}
                  sx={{ display: 'block', width: '100%', textAlign: 'left', borderRadius: '10px', py: 0.5 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', mb: 0.75, gap: 1 }}>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{s.label} <Typography component="span" variant="caption" color="text.secondary">· {s.note}</Typography></Typography>
                    <Typography variant="body2" sx={{ fontWeight: 800, color: tone(s.percent), display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      {s.percent}%<ChevronDown size={15} style={{ transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />
                    </Typography>
                  </Box>
                  <Bar percent={s.percent} />
                </ButtonBase>
                <Collapse in={isOpen} unmountOnExit>
                  <Box sx={{ pt: 1.5, pb: 0.5, display: 'grid', gap: 1, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, columnGap: 3 }}>
                    {s.fields.map((f) => (
                      <Box key={f.key}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
                          <Typography variant="caption" sx={{ fontWeight: 600 }} title={f.rule}>{f.label}</Typography>
                          <Typography variant="caption" color="text.secondary">
                            {f.missing === 0 ? 'complete' : `${f.missing.toLocaleString()} missing`} · {f.percent}%
                          </Typography>
                        </Box>
                        <Bar percent={f.percent} />
                      </Box>
                    ))}
                    <Typography component={RouterLink} to={LINKS[s.key] ?? '/'} variant="caption" color="primary" sx={{ fontWeight: 700, gridColumn: '1 / -1', mt: 0.5, textDecoration: 'none' }}>
                      {s.key === 'parish' ? 'Open Parish settings →' : `Open ${s.label} →`}
                    </Typography>
                  </Box>
                </Collapse>
              </Box>
            )
          })}
        </Box>
      </Box>
    </Card>
  )
}
