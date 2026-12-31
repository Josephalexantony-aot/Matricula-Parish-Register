import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Box, ButtonBase, Card, IconButton, Skeleton, Tooltip, Typography } from '@mui/material'
import { BookOpen, Plus } from 'lucide-react'
import { api } from '../api'
import { PageHeader } from '../components/common'
import { IconBadge, moduleIcon } from '../components/ui'
import { useMeta } from '../meta'

/** All sacrament registers together, in the layout of the old system's Registers page (3 × 3). */
export default function RegistersPage() {
  const nav = useNavigate()
  const meta = useMeta()
  const stats = useQuery({ queryKey: ['stats'], queryFn: () => api.get<{ registers: { key: string; title: string; total: number }[] }>('/stats') })
  const modules = (meta.data?.modules ?? []).filter((m) => m.menu === 'Registers' && !m.hiddenInMenu)
  const count = (key: string) => stats.data?.registers.find((r) => r.key === key)?.total

  return (
    <>
      <PageHeader title="Registers" subtitle="The parish registers: choose one to search it, open an entry or add a new one." />
      <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' } }}>
        {meta.isLoading && [0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} variant="rounded" height={120} sx={{ borderRadius: '18px' }} />)}
        {modules.map((m) => {
          const [Icon, accent] = moduleIcon[m.key] ?? [BookOpen, 'blue' as const]
          const n = count(m.key)
          return (
            <Card key={m.key} sx={{ position: 'relative', '&:hover': { transform: 'translateY(-2px)' } }}>
              <ButtonBase onClick={() => nav(`/m/${m.key}`)} sx={{ display: 'flex', alignItems: 'center', gap: 2, p: 2.5, width: '100%', justifyContent: 'flex-start', textAlign: 'left', borderRadius: '18px' }}>
                <IconBadge icon={Icon} accent={accent} size={56} />
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 700, fontSize: 17, lineHeight: 1.25 }}>{m.title}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {n === undefined ? <Skeleton width={70} /> : `${n.toLocaleString()} ${n === 1 ? 'entry' : 'entries'}`}
                  </Typography>
                </Box>
              </ButtonBase>
              {m.canCreate && (
                <Tooltip title={`New ${m.singular.toLowerCase()}`}>
                  <IconButton size="small" onClick={() => nav(`/m/${m.key}/new`)} aria-label={`New ${m.singular}`}
                    sx={{ position: 'absolute', top: 10, right: 10, background: 'rgba(120,110,170,0.12)' }}>
                    <Plus size={16} />
                  </IconButton>
                </Tooltip>
              )}
            </Card>
          )
        })}
      </Box>
    </>
  )
}
