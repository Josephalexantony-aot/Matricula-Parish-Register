import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQueries, useQuery } from '@tanstack/react-query'
import { Box, ButtonBase, Card, Skeleton, Typography } from '@mui/material'
import { ScrollText, Search as SearchIcon } from 'lucide-react'
import { api, qs } from '../api'
import { PageHeader } from '../components/common'
import { IconBadge, menuIcon, moduleIcon } from '../components/ui'
import { recordPath, useMeta, type ModuleDef } from '../meta'
import { fmtDate } from '../format'

interface LookupItem { id: string; title: string; subtitle?: string | null }

/** Searches families, members, registers and certificates at once (header search box / Ctrl K). */
export default function SearchPage() {
  const [sp] = useSearchParams()
  const q = (sp.get('q') ?? '').trim()
  const nav = useNavigate()
  const meta = useMeta()
  const modules = (meta.data?.modules ?? []).filter((m) => ['Parish', 'Registers', 'Institutions'].includes(m.menu))
  const results = useQueries({
    queries: modules.map((m) => ({
      queryKey: ['search', m.key, q],
      queryFn: () => api.get<LookupItem[]>(`/m/${m.key}/lookup${qs({ q, take: 8 })}`),
      enabled: q.length > 0,
      staleTime: 30_000,
    })),
  })
  const certs = useQuery({
    queryKey: ['search', 'certificates', q],
    queryFn: () => api.get<{ items: { id: string; serialNo: number; certificateType: string; name: string; issueDate: string | null; sourceId: string | null; typeKey: string }[] }>(`/certificates${qs({ q, pageSize: 8 })}`),
    enabled: q.length > 0,
  })
  const loading = results.some((r) => r.isLoading) || certs.isLoading
  const groups = modules.map((m, i) => ({ m, items: results[i]?.data ?? [] })).filter((g) => g.items.length > 0)
  const total = groups.reduce((n, g) => n + g.items.length, 0) + (certs.data?.items.length ?? 0)

  return (
    <>
      <PageHeader title={q ? `Results for “${q}”` : 'Search'} subtitle={q ? (loading ? 'Searching…' : `${total} matches`) : 'Type in the search box above (Ctrl K) and press Enter.'} />
      {loading && <Card sx={{ p: 2 }}>{[0, 1, 2].map((i) => <Skeleton key={i} height={40} />)}</Card>}
      {!loading && q && total === 0 && (
        <Card sx={{ p: 4, textAlign: 'center' }}>
          <IconBadge icon={SearchIcon} accent="blue" size={48} />
          <Typography sx={{ mt: 2 }}>Nothing found. Try part of a name, a house name or a number.</Typography>
        </Card>
      )}
      <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' } }}>
        {groups.map(({ m, items }) => <Group key={m.key} m={m} items={items} onOpen={(id) => nav(recordPath(m, id))} />)}
        {(certs.data?.items.length ?? 0) > 0 && (
          <Card sx={{ p: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 1 }}>
              <IconBadge icon={ScrollText} accent="purple" size={30} />
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Certificates</Typography>
            </Box>
            {certs.data!.items.map((c) => (
              <Row key={c.id} title={`No. ${c.serialNo} · ${c.name}`} subtitle={`${c.certificateType} · ${fmtDate(c.issueDate)}`}
                onClick={() => c.sourceId && c.typeKey !== 'legacy' && window.open(`/certificates/${c.id}/print`, '_blank')} />
            ))}
          </Card>
        )}
      </Box>
    </>
  )
}

function Group({ m, items, onOpen }: { m: ModuleDef; items: LookupItem[]; onOpen: (id: string) => void }) {
  const [Icon, accent] = moduleIcon[m.key] ?? menuIcon[m.menu] ?? [SearchIcon, 'blue']
  return (
    <Card sx={{ p: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 1 }}>
        <IconBadge icon={Icon} accent={accent} size={30} />
        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{m.title}</Typography>
      </Box>
      {items.map((it) => <Row key={it.id} title={it.title} subtitle={it.subtitle} onClick={() => onOpen(it.id)} />)}
    </Card>
  )
}

function Row({ title, subtitle, onClick }: { title: string; subtitle?: string | null; onClick: () => void }) {
  return (
    <ButtonBase onClick={onClick} sx={(t) => ({
      display: 'block', width: '100%', textAlign: 'left', px: 1.25, py: 0.9, borderRadius: '12px',
      '&:hover': { background: t.palette.mode === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.6)' },
    })}>
      <Typography variant="body2" sx={{ fontWeight: 650 }}>{title}</Typography>
      {subtitle && <Typography variant="caption" color="text.secondary">{subtitle}</Typography>}
    </ButtonBase>
  )
}
