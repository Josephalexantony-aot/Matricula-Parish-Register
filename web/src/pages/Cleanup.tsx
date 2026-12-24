import { useEffect, useMemo, useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert, Box, Button, Card, Checkbox, Chip, CircularProgress, Collapse, Dialog, DialogActions, DialogContent, DialogTitle, Link, Skeleton,
  Stack, TextField, Typography,
} from '@mui/material'
import { ArchiveRestore, CheckCircle2, ChevronDown, ChevronUp, Download, Eraser, Layers, RefreshCw, ShieldCheck } from 'lucide-react'
import { ApiError, api } from '../api'
import { ErrorBox } from '../components/common'
import { IconBadge, Pill } from '../components/ui'
import { SERIF } from '../theme'

interface Group {
  key: string
  module: string
  moduleTitle: string
  tier: 'exact' | 'sameExceptNumber'
  total: number
  removable: number
  blocked: number
  keepId: string
  title: string
  summary: { label: string; value: string }[]
  suggested: boolean
}
interface Scan {
  scannedAt: string
  groups: Group[]
  totals: { groups: number; removable: number; blocked: number }
  modules: { key: string; title: string; groups: number; removable: number }[]
}
interface Result { backup: string; removed: number; groupsCleaned: number; changedSinceScan: number; skipped: { reason: string; count: number }[] }

const csv = (v: unknown) => { const t = v == null ? '' : String(v); return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t }

/**
 * Data clean-up (administrators). Finds register entries and members that are copies of each other, shows them, and removes the
 * extra copies only when an administrator confirms. A backup is taken first, one copy of every group stays, and anything a
 * certificate or an attachment depends on is left alone.
 */
export default function CleanupPage() {
  const qc = useQueryClient()
  const scan = useQuery({ queryKey: ['cleanup-scan'], queryFn: () => api.get<Scan>('/cleanup/scan'), staleTime: 0, gcTime: 0 })
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [showSmall, setShowSmall] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [typed, setTyped] = useState('')
  const [result, setResult] = useState<Result | null>(null)

  // Runaway copies (identical, ten or more) are ticked for the reviewer; everything else starts unticked.
  useEffect(() => { if (scan.data) setPicked(new Set(scan.data.groups.filter((g) => g.suggested).map((g) => g.key))) }, [scan.data])

  const groups = scan.data?.groups ?? []
  const big = groups.filter((g) => g.suggested)
  const small = groups.filter((g) => !g.suggested)
  const chosen = useMemo(() => groups.filter((g) => picked.has(g.key)), [groups, picked])
  const removing = chosen.reduce((a, g) => a + g.removable, 0)
  const byModule = useMemo(() => {
    const m = new Map<string, number>()
    chosen.forEach((g) => m.set(g.moduleTitle, (m.get(g.moduleTitle) ?? 0) + g.removable))
    return [...m.entries()]
  }, [chosen])

  const apply = useMutation({
    mutationFn: () => api.post<Result>('/cleanup/apply', { keys: [...picked], confirm: typed }),
    onSuccess: (r) => { setResult(r); setConfirm(false); setTyped(''); qc.invalidateQueries(); scan.refetch() },
  })

  function toggle(key: string) { setPicked((p) => { const n = new Set(p); if (n.has(key)) n.delete(key); else n.add(key); return n }) }

  function download() {
    const lines = [['Register', 'Type', 'Copies found', 'Will be removed', 'Kept because a certificate or file depends on them', 'Record', 'Details'].map(csv).join(',')]
    for (const g of groups)
      lines.push([g.moduleTitle, g.tier === 'exact' ? 'Identical in every field' : 'Identical except the registration number', g.total, g.removable, g.blocked, g.title,
        g.summary.map((s) => `${s.label}: ${s.value}`).join('; ')].map(csv).join(','))
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob)
    a.download = `data-clean-up-list-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  }

  const err = apply.error instanceof ApiError ? apply.error.message : apply.error ? 'The clean-up could not be done.' : null

  return (
    <>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} useFlexGap sx={{ mb: 3, alignItems: { sm: 'flex-end' }, justifyContent: 'space-between' }}>
        <Stack direction="row" spacing={2} sx={{ alignItems: 'center', minWidth: 0 }}>
          <IconBadge icon={Eraser} accent="coral" size={58} />
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontFamily: SERIF, fontSize: { xs: 34, md: 44 }, fontWeight: 700, lineHeight: 1 }}>Data clean-up</Typography>
            <Typography color="text.secondary" sx={{ mt: 0.75 }}>Find entries that are copies of each other, and remove the extra copies safely.</Typography>
          </Box>
        </Stack>
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexShrink: 0 }}>
          <Button variant="outlined" startIcon={<RefreshCw size={17} />} onClick={() => scan.refetch()} disabled={scan.isFetching}>Scan again</Button>
          <Button variant="outlined" startIcon={<Download size={17} />} onClick={download} disabled={!groups.length}>Download list</Button>
        </Stack>
      </Stack>

      <Alert severity="info" icon={<ShieldCheck size={20} />} sx={{ mb: 3 }}>
        <b>How this stays safe.</b> Looking changes nothing. When you clean up, a <b>full backup is taken first</b> (you can go back to it in{' '}
        <Link component={RouterLink} to="/backups">Administrator → Backups</Link>), <b>one copy of every group always stays</b>, and a copy that a certificate was issued from, or that has
        photos or documents, is <b>never removed</b>. Every clean-up is written to the <Link component={RouterLink} to="/activity">Activity log</Link>.
        A register is a legal record: check the list with the vicar, and the register book where in doubt, before you clean.
      </Alert>

      {scan.error && <ErrorBox error={scan.error} />}

      {scan.isLoading ? (
        <Stack spacing={1.5}><Skeleton variant="rounded" height={90} /><Skeleton variant="rounded" height={140} /><Skeleton variant="rounded" height={140} /></Stack>
      ) : scan.data && groups.length === 0 ? (
        <Card sx={{ p: 4, textAlign: 'center' }}>
          <CheckCircle2 size={48} color="#14a38b" />
          <Typography variant="h6" sx={{ mt: 1 }}>No copies found</Typography>
          <Typography color="text.secondary">The registers and the member list have no entries that are copies of each other.</Typography>
        </Card>
      ) : scan.data && (
        <>
          <Box sx={{ display: 'grid', gap: 2, mb: 3, gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))' }}>
            <Stat label="Groups of copies" value={scan.data.totals.groups} icon={Layers} accent="purple" note="Each group is one entry saved more than once" />
            <Stat label="Extra copies" value={scan.data.totals.removable} icon={Eraser} accent="coral" note="Can be removed; one copy of each group stays" />
            <Stat label="Kept for safety" value={scan.data.totals.blocked} icon={ShieldCheck} accent="teal" note="A certificate or a file depends on them" />
          </Box>

          <Stack direction="row" spacing={1} useFlexGap sx={{ mb: 2, alignItems: 'center', flexWrap: 'wrap' }}>
            <Typography sx={{ fontWeight: 700, mr: 1 }}>Choose:</Typography>
            <Chip clickable label={`Suggested (${big.length})`} variant="outlined" onClick={() => setPicked(new Set(big.map((g) => g.key)))} />
            <Chip clickable label="Select all" variant="outlined" onClick={() => setPicked(new Set(groups.map((g) => g.key)))} />
            <Chip clickable label="None" variant="outlined" onClick={() => setPicked(new Set())} />
            <Typography variant="body2" color="text.secondary" sx={{ ml: 1 }}>
              Suggested = identical in every field and found ten or more times (almost certainly a repeated save).
            </Typography>
          </Stack>

          {big.length > 0 && <GroupList title="Large runs of identical copies" hint="Almost certainly accidents: the same entry saved again and again." groups={big} picked={picked} toggle={toggle} />}
          {small.length > 0 && (
            <>
              <Button onClick={() => setShowSmall((s) => !s)} endIcon={showSmall ? <ChevronUp size={18} /> : <ChevronDown size={18} />} sx={{ my: 1 }}>
                Smaller groups ({small.length}): check each one against the register book
              </Button>
              <Collapse in={showSmall} unmountOnExit>
                <GroupList title="Smaller groups" hint="Two to nine copies. Some may be genuine repeats, so none is ticked for you." groups={small} picked={picked} toggle={toggle} />
              </Collapse>
            </>
          )}

          {/* what will happen */}
          <Card sx={(t) => ({ position: 'sticky', bottom: 16, mt: 3, p: 2, zIndex: 3, boxShadow: t.shadows[8] })}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' }, justifyContent: 'space-between' }}>
              <Box>
                <Typography sx={{ fontWeight: 700 }}>
                  {picked.size === 0 ? 'Nothing chosen' : `${picked.size} group${picked.size === 1 ? '' : 's'} chosen: ${removing.toLocaleString()} extra copies will be removed`}
                </Typography>
                <Typography variant="body2" color="text.secondary">One copy of each group is kept. A backup is taken first.</Typography>
              </Box>
              <Button variant="contained" color="error" startIcon={<Eraser size={18} />} disabled={picked.size === 0 || removing === 0} onClick={() => { setConfirm(true); apply.reset() }}>
                Clean up…
              </Button>
            </Stack>
          </Card>
        </>
      )}

      {/* confirmation */}
      <Dialog open={confirm} onClose={() => !apply.isPending && setConfirm(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Remove {removing.toLocaleString()} extra copies?</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5}>
            <Box>
              {byModule.map(([name, n]) => (
                <Box key={name} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.25 }}><span>{name}</span><b>{n.toLocaleString()}</b></Box>
              ))}
            </Box>
            <Alert severity="warning">
              This removes entries from the parish registers. A <b>full backup is taken first</b>, so it can be undone from System → Backups, but the people who
              are responsible for the registers should agree to it first.
            </Alert>
            {err && <Alert severity="error">{err}</Alert>}
            <TextField autoFocus fullWidth label="Type CLEAN to confirm" value={typed} onChange={(e) => setTyped(e.target.value)} disabled={apply.isPending} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirm(false)} disabled={apply.isPending}>Cancel</Button>
          <Button variant="contained" color="error" onClick={() => apply.mutate()} disabled={typed.trim().toUpperCase() !== 'CLEAN' || apply.isPending}
            startIcon={apply.isPending ? <CircularProgress size={16} color="inherit" /> : <Eraser size={18} />}>
            {apply.isPending ? 'Cleaning…' : 'Remove the copies'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* result */}
      <Dialog open={!!result} onClose={() => setResult(null)} maxWidth="sm" fullWidth>
        <DialogTitle>Clean-up done</DialogTitle>
        <DialogContent>
          {result && (
            <Stack spacing={1.5}>
              <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                <CheckCircle2 size={36} color="#14a38b" />
                <Typography variant="h6">{result.removed.toLocaleString()} extra copies removed from {result.groupsCleaned} group{result.groupsCleaned === 1 ? '' : 's'}</Typography>
              </Stack>
              <Alert severity="info" icon={<ArchiveRestore size={20} />}>
                A backup was taken first: <b>{result.backup}</b>. To undo, open <Link component={RouterLink} to="/backups" onClick={() => setResult(null)}>Administrator → Backups</Link> and restore it.
              </Alert>
              {result.changedSinceScan > 0 && <Alert severity="warning">{result.changedSinceScan} chosen group(s) had changed since the scan and were left alone. Scan again.</Alert>}
              {result.skipped.length > 0 && (
                <Alert severity="warning">
                  Some copies were kept because something still depends on them:
                  <Box component="ul" sx={{ m: 0, pl: 2.5 }}>{result.skipped.slice(0, 6).map((s) => <li key={s.reason}>{s.count} × {s.reason}</li>)}</Box>
                </Alert>
              )}
            </Stack>
          )}
        </DialogContent>
        <DialogActions><Button variant="contained" onClick={() => setResult(null)}>Close</Button></DialogActions>
      </Dialog>
    </>
  )
}

function Stat({ label, value, note, icon, accent }: { label: string; value: number; note: string; icon: typeof Eraser; accent: 'purple' | 'coral' | 'teal' }) {
  return (
    <Card sx={{ p: 2 }}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 1 }}>
        <Box>
          <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>{label}</Typography>
          <Typography sx={{ fontSize: 34, fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.15 }}>{value.toLocaleString()}</Typography>
        </Box>
        <IconBadge icon={icon} accent={accent} size={44} />
      </Stack>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>{note}</Typography>
    </Card>
  )
}

function GroupList({ title, hint, groups, picked, toggle }: { title: string; hint: string; groups: Group[]; picked: Set<string>; toggle: (k: string) => void }) {
  return (
    <Box sx={{ mb: 2 }}>
      <Typography variant="h6" sx={{ fontSize: 17 }}>{title}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.25 }}>{hint}</Typography>
      <Stack spacing={1}>
        {groups.map((g) => {
          const on = picked.has(g.key)
          return (
            <Card key={g.key} onClick={() => toggle(g.key)} sx={{ p: 1.5, cursor: 'pointer', outline: on ? '2px solid rgb(var(--accent-rgb))' : 'none', transition: 'outline .12s' }}>
              <Stack direction="row" spacing={1.5} sx={{ alignItems: 'flex-start' }}>
                <Checkbox checked={on} sx={{ mt: -0.5 }} onClick={(e) => e.stopPropagation()} onChange={() => toggle(g.key)} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                    <Typography sx={{ fontWeight: 700 }}>{g.title}</Typography>
                    <Pill accent="blue">{g.moduleTitle}</Pill>
                    <Pill accent={g.tier === 'exact' ? 'coral' : 'gold'}>{g.tier === 'exact' ? 'Identical' : 'Same except the number'}</Pill>
                  </Stack>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                    {g.summary.slice(0, 5).map((s) => `${s.label}: ${s.value}`).join(' · ')}
                  </Typography>
                </Box>
                <Box sx={{ textAlign: 'right', flexShrink: 0 }}>
                  <Typography sx={{ fontWeight: 800, fontSize: 20, lineHeight: 1.1 }}>{g.total.toLocaleString()}</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>copies</Typography>
                  <Typography variant="caption" sx={{ display: 'block', color: '#c0392b', fontWeight: 700 }}>remove {g.removable.toLocaleString()}</Typography>
                  {g.blocked > 0 && <Typography variant="caption" sx={{ display: 'block', color: '#14806b', fontWeight: 700 }}>{g.blocked} kept (certificate/file)</Typography>}
                </Box>
              </Stack>
            </Card>
          )
        })}
      </Stack>
    </Box>
  )
}
