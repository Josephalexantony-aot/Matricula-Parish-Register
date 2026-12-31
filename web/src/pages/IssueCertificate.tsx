import { ALL_ROWS, usePageSize } from '../components/Pager'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link as RouterLink, useSearchParams } from 'react-router-dom'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Alert, Box, Button, ButtonBase, Card, MenuItem, Pagination, Stack, TextField, Typography } from '@mui/material'
import {
  Baby, BadgeCheck, ArrowRightLeft, Check, ChevronRight, Church, FileCheck, Flame, Flower2, Gem, GraduationCap, HandHeart, Heart,
  History, Home, Landmark, Printer, ScrollText, ShieldCheck, Users, Wheat, Droplets, type LucideIcon,
} from 'lucide-react'
import { api, qs, type Paged } from '../api'
import { useAuth } from '../auth'
import { CertificatePreview } from '../components/CertificatePreview'
import { ErrorBox, Loading, SearchBox } from '../components/common'
import { IconBadge } from '../components/ui'
import { useDebounced } from '../hooks'
import { useMeta, type CertificateTypeRef, type ModuleDef, type RecordData } from '../meta'
import { SERIF, type Accent } from '../theme'

/** Icon, colour and a one-line purpose for each certificate type. */
const LOOK: Record<string, { icon: LucideIcon; accent: Accent; hint: string }> = {
  baptism: { icon: Droplets, accent: 'blue', hint: 'Extract from the Baptism Register' },
  birth: { icon: Baby, accent: 'blue', hint: 'Date and place of birth, from the baptism entry' },
  communion: { icon: Wheat, accent: 'gold', hint: 'First Holy Communion' },
  confirmation: { icon: Flame, accent: 'coral', hint: 'Sacrament of Confirmation' },
  nocBetrothal: { icon: FileCheck, accent: 'purple', hint: 'Form A · no-objection before betrothal' },
  betrothal: { icon: Gem, accent: 'purple', hint: 'Form B · betrothal entry' },
  nocMarriage: { icon: FileCheck, accent: 'purple', hint: 'Form C · no-objection for marriage' },
  marriage: { icon: Heart, accent: 'coral', hint: 'Form D · marriage entry' },
  marriageConfirmed: { icon: BadgeCheck, accent: 'coral', hint: 'Form E · register entry confirmed' },
  marriageCivil: { icon: Landmark, accent: 'gold', hint: 'For civil and legal purposes' },
  death: { icon: Flower2, accent: 'purple', hint: 'From the Death Register' },
  transfer: { icon: ArrowRightLeft, accent: 'teal', hint: 'Moving to another parish' },
  aalmasthithi: { icon: Home, accent: 'gold', hint: 'Family status with every current member' },
  godparent: { icon: HandHeart, accent: 'teal', hint: 'Eligibility to be a godparent' },
  conduct: { icon: ShieldCheck, accent: 'teal', hint: 'Character and conduct' },
  parishioner: { icon: Church, accent: 'blue', hint: 'Proof of parish membership' },
  community: { icon: Users, accent: 'teal', hint: 'Community certificate' },
  preMarriage: { icon: GraduationCap, accent: 'purple', hint: 'Marriage Preparation Course application' },
}

/** Groups shown on the page, by the register or list a certificate is issued from. */
/** Certificates under "Other certificates"; every other one (except the birth certificate, not offered here) is a sacrament. */
const OTHER = ['death', 'transfer', 'aalmasthithi', 'godparent', 'conduct', 'parishioner', 'community', 'preMarriage']
/** Not offered on this page. */
const GROUPS: { title: string; icon: LucideIcon; accent: Accent; has: (key: string) => boolean }[] = [
  { title: 'Sacraments', icon: Droplets, accent: 'blue', has: (k) => !OTHER.includes(k) },
  { title: 'Other certificates', icon: ScrollText, accent: 'teal', has: (k) => OTHER.includes(k) },
]


interface Choice { type: CertificateTypeRef; module: ModuleDef }

const look = (key: string) => LOOK[key] ?? { icon: ScrollText, accent: 'purple' as Accent, hint: '' }

/** Round numbered marker for the two steps. */
function Step({ n, title, note }: { n: number; title: string; note?: string }) {
  return (
    <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mb: 2 }}>
      <Box sx={{
        width: 34, height: 34, borderRadius: '50%', display: 'grid', placeItems: 'center', fontWeight: 800, color: '#fff', flexShrink: 0,
        background: 'linear-gradient(135deg, #f0bf5b, #d38b1c)', boxShadow: '0 6px 16px -4px rgba(217,150,43,0.55), inset 0 1px 0 rgba(255,255,255,0.5)',
      }}>{n}</Box>
      <Box>
        <Typography sx={{ fontFamily: SERIF, fontSize: 26, fontWeight: 700, lineHeight: 1.1 }}>{title}</Typography>
        {note && <Typography variant="body2" color="text.secondary">{note}</Typography>}
      </Box>
    </Stack>
  )
}

/** One page to issue any certificate: pick the certificate, find the record it is about, then issue. */
export default function IssueCertificatePage() {
  const meta = useMeta()
  const { canEdit } = useAuth()
  const [params, setParams] = useSearchParams()
  const [text, setText] = useState('')
  const q = useDebounced(text)
  const [issuing, setIssuing] = useState<RecordData | null>(null)
  // after a certificate is chosen, scroll down to step 2 (finding the person)
  const step2 = useRef<HTMLDivElement>(null)
  const scrollToStep2 = useRef(false)
  const [page, setPage] = useState(1)
  const [size, setSize] = usePageSize('issue-pick')   // rows per page: 10 / 30 / 50 / All

  const choices = useMemo<Choice[]>(
    () => (meta.data?.modules ?? []).flatMap((m) => m.certificates.map((t) => ({ type: t, module: m }))),
    [meta.data],
  )
  const picked = choices.find((c) => c.type.key === params.get('type')) ?? null
  useEffect(() => { setText(''); setPage(1) }, [picked?.type.key])
  useEffect(() => { setPage(1) }, [q])   // a new search starts again at the first page

  const list = useQuery({
    queryKey: ['issue-pick', picked?.module.key, q, page, size],
    enabled: !!picked,
    queryFn: () => api.get<Paged<RecordData>>(`/m/${picked!.module.key}${qs({ q, page, pageSize: size, nameOnly: true, sort: q ? undefined : picked!.module.defaultSort, desc: q ? undefined : picked!.module.defaultSortDesc })}`),
    placeholderData: keepPreviousData,
  })

  // (before the early returns below: hooks must run in the same order on every render)
  useEffect(() => {
    if (!scrollToStep2.current) return
    scrollToStep2.current = false
    window.setTimeout(() => step2.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60)
  }, [picked?.type.key])
  if (meta.isLoading) return <Loading />
  if (meta.error) return <ErrorBox error={meta.error} />
  const pl = picked ? look(picked.type.key) : null

  return (
    <>
      {/* hero */}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} useFlexGap sx={{ mb: 3.5, alignItems: { sm: 'flex-end' }, justifyContent: 'space-between' }}>
        <Stack direction="row" spacing={2} sx={{ alignItems: 'center', minWidth: 0 }}>
          <IconBadge icon={ScrollText} accent="purple" size={58} />
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontFamily: SERIF, fontSize: { xs: 34, md: 44 }, fontWeight: 700, lineHeight: 1 }}>Issue a Certificate</Typography>
            <Typography color="text.secondary" sx={{ mt: 0.75 }}>Choose the certificate, find the person or family, and print it. Every certificate is recorded.</Typography>
          </Box>
        </Stack>
        <Button variant="outlined" startIcon={<History size={17} />} component={RouterLink} to="/certificates" sx={{ flexShrink: 0 }}>Certificates issued</Button>
      </Stack>

      {!canEdit && <Alert severity="info" sx={{ mb: 2.5 }}>Your access is view-only. Ask the Vicar or a Parish Secretary to issue certificates.</Alert>}

      {/* step 1 */}
      <Step n={1} title="Which certificate?" note="Pick one. You can change your choice at any time." />
      <Stack spacing={2.25} sx={{ mb: 4 }}>
        {GROUPS.map((g) => {
          const items = choices.filter((c) => g.has(c.type.key))
          if (!items.length) return null
          return (
            <Card key={g.title} sx={{ p: { xs: 1.75, md: 2.5 } }}>
              <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mb: 1.75 }}>
                <IconBadge icon={g.icon} accent={g.accent} size={38} />
                <Box>
                  <Typography variant="h6" sx={{ fontSize: 17, lineHeight: 1.2 }}>{g.title}</Typography>
                </Box>
              </Stack>
              <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
                {items.map((c) => {
                  const on = picked?.type.key === c.type.key
                  const l = look(c.type.key)
                  return (
                    <ButtonBase key={c.type.key} onClick={() => { setParams({ type: c.type.key }, { replace: true }); scrollToStep2.current = true }} aria-pressed={on}
                      sx={(t) => ({
                        position: 'relative', display: 'flex', alignItems: 'center', gap: 1.5, textAlign: 'left', justifyContent: 'flex-start',
                        p: 1.75, borderRadius: '18px', minHeight: 84,
                        background: on ? 'rgba(var(--accent-rgb), 0.12)' : t.palette.mode === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.9)',
                        border: `1.5px solid ${on ? 'rgb(var(--accent-rgb))' : t.palette.mode === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.95)'}`,
                        boxShadow: on ? '0 10px 26px -12px rgba(var(--accent-rgb), 0.6)' : 'inset 0 1px 0 rgba(255,255,255,0.4), 0 6px 18px -14px rgba(30,25,60,0.35)',
                        transition: 'transform .16s ease, box-shadow .16s ease, background .16s ease',
                        '&:hover': { transform: 'translateY(-2px)', boxShadow: '0 14px 28px -14px rgba(30,25,60,0.4), inset 0 1px 0 rgba(255,255,255,0.4)' },
                      })}>
                      <IconBadge icon={l.icon} accent={l.accent} size={46} />
                      <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Typography sx={{ fontWeight: 700, lineHeight: 1.25 }}>{c.type.name}</Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25, lineHeight: 1.35 }}>{l.hint}</Typography>
                      </Box>
                      {on
                        ? <Box sx={{ width: 24, height: 24, borderRadius: '50%', display: 'grid', placeItems: 'center', color: '#fff', background: 'rgb(var(--accent-rgb))', flexShrink: 0 }}><Check size={15} strokeWidth={3} /></Box>
                        : <ChevronRight size={18} style={{ opacity: 0.35, flexShrink: 0 }} />}
                    </ButtonBase>
                  )
                })}
              </Box>
            </Card>
          )
        })}
      </Stack>

      {/* step 2 */}
      {picked && pl && (
        <>
          <Box ref={step2} sx={{ scrollMarginTop: '96px' }} />
          <Step n={2} title={`Whose ${picked.type.name}?`} note={picked.module.key === 'families' ? 'Find the family' : picked.module.key === 'parishioners' ? 'Find the member' : `Find the entry in the ${picked.module.title.toLowerCase()}`} />
          <Card sx={{ p: { xs: 1.75, md: 2.5 } }}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mb: 2 }}>
              <IconBadge icon={pl.icon} accent={pl.accent} size={44} />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography sx={{ fontWeight: 700 }}>{picked.type.name}</Typography>
                <Typography variant="body2" color="text.secondary" noWrap>{pl.hint}</Typography>
              </Box>
              <Button component={RouterLink} to={`/m/${picked.module.key}`} endIcon={<ChevronRight size={16} />} sx={{ whiteSpace: 'nowrap' }}>Full list</Button>
            </Stack>
            <Box sx={{ mb: 1.5 }}>
              <SearchBox value={text} onChange={setText} placeholder={`Search by name, house or number…`} />
            </Box>
            {list.isLoading ? <Loading /> : list.error ? <ErrorBox error={list.error} /> : (
              <>
                {list.data?.items.length === 0 && <Typography color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>Nothing found. Try another spelling, or open the full list.</Typography>}
                <Stack spacing={1}>
                  {list.data?.items.map((r) => {
                    const sub = picked.module.subtitleField ? r[picked.module.subtitleField] : null
                    const name = String(r._title || '—')
                    return (
                      <Stack key={r.id} direction="row" spacing={1.5} sx={(t) => ({
                        alignItems: 'center', p: 1.25, borderRadius: '16px',
                        background: t.palette.mode === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.9)',
                        border: `1px solid ${t.palette.mode === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.9)'}`,
                        transition: 'background .15s ease', '&:hover': { background: t.palette.mode === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.95)' },
                      })}>
                        <Box sx={{
                          width: 40, height: 40, borderRadius: '50%', display: 'grid', placeItems: 'center', flexShrink: 0, fontWeight: 800, color: '#fff',
                          background: 'linear-gradient(135deg, #8b7cf0, #5b6cf0)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.4)',
                        }}>{name.trim().charAt(0).toUpperCase()}</Box>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography sx={{ fontWeight: 650 }} noWrap>{name}</Typography>
                          {sub != null && sub !== '' && <Typography variant="body2" color="text.secondary" noWrap>{String(sub)}</Typography>}
                        </Box>
                        <Button variant="contained" size="small" startIcon={<Printer size={15} />} disabled={!canEdit} onClick={() => setIssuing(r)}>Issue</Button>
                      </Stack>
                    )
                  })}
                </Stack>
                {(list.data?.total ?? 0) > 10 && (
                  <Stack className="cdms-pager" direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={(t) => ({
                    mt: 2, alignItems: 'center', justifyContent: 'space-between', position: 'sticky', bottom: 0, zIndex: 3, py: 1, px: 1.5,
                    borderRadius: '14px', bgcolor: t.palette.mode === 'dark' ? 'rgba(22, 28, 44, 0.94)' : 'rgba(255, 255, 255, 0.94)',
                    backdropFilter: 'blur(10px)', boxShadow: '0 -8px 18px -14px rgba(20, 25, 60, 0.45)',
                  })}>
                    <Typography variant="body2" color="text.secondary">
                      {size >= ALL_ROWS ? `All ${list.data?.total.toLocaleString()}`
                        : <>{(page - 1) * size + 1}–{(page - 1) * size + (list.data?.items.length ?? 0)} of {list.data?.total.toLocaleString()}</>}
                      {q ? '' : ' · type a name to narrow the list'}
                    </Typography>
                    <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                      <TextField select size="small" label="Rows per page" value={size} sx={{ minWidth: 130 }}
                        onChange={(e) => { setSize(Number(e.target.value)); setPage(1) }}>
                        {[10, 30, 50].map((n) => <MenuItem key={n} value={n}>{n}</MenuItem>)}
                        <MenuItem value={ALL_ROWS}>All</MenuItem>
                      </TextField>
                      {size < ALL_ROWS && (
                        <Pagination page={page} count={Math.ceil((list.data?.total ?? 0) / size)} onChange={(_, v) => setPage(v)}
                          shape="rounded" color="primary" siblingCount={1} boundaryCount={1} />
                      )}
                    </Stack>
                  </Stack>
                )}
              </>
            )}
          </Card>
        </>
      )}

      {/* the same window as on the member page: the certificate as it prints, its details to correct, then issue */}
      {picked && issuing && (
        <CertificatePreview type={picked.type} module={picked.module.key} recordId={issuing.id} party={picked.type.parties?.[0] ?? null}
          onClose={() => setIssuing(null)} />
      )}
    </>
  )
}
