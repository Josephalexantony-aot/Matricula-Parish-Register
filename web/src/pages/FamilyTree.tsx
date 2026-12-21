import { Fragment, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Alert, Box, Breadcrumbs, Button, Card, Link, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material'
import { Maximize2, Minimize2, Printer } from 'lucide-react'
import { api } from '../api'
import { ErrorBox, Loading, PageHeader } from '../components/common'
import { ageOf, buildFamilyTree, type FamilyTree, type TreeMember, type TreePerson, type TreeUnit } from '../familyTree'

interface TreeData {
  family: { id: string; name: string; nameMalayalam: string | null; familyNo: number | null; headPerson: string | null; headFatherName: string | null; headMotherName: string | null; status: string; ward: string | null }
  members: TreeMember[]
}

const GONE: Record<string, string> = { Deceased: 'Deceased', TransferredOut: 'Transferred', TempTransferred: 'Temporarily away', MarriedOut: 'Married out', ToTransfer: 'To transfer' }

/** One family's tree: the head, spouse, children, grandchildren and the children's spouses. */
export default function FamilyTreePage() {
  const { id } = useParams()
  const nav = useNavigate()
  const { data, isLoading, error } = useQuery({ queryKey: ['family-tree', id], queryFn: () => api.get<TreeData>(`/families/${id}/tree-data`) })
  const tree = useMemo(() => (data ? buildFamilyTree(data.members) : null), [data])

  // Natural width of the tree (measured at 100%), used to fit it to the screen and to the printed page.
  const holder = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const [natural, setNatural] = useState(0)
  const [avail, setAvail] = useState(0)
  const [fit, setFit] = useState(true)
  useLayoutEffect(() => {
    const el = inner.current
    if (!el) return
    el.style.zoom = '1'
    setNatural(el.scrollWidth)
    el.style.zoom = ''
    const measure = () => setAvail(holder.current?.clientWidth ?? 0)
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [tree])
  // never enlarge, and never shrink below a size that can still be read
  const screenZoom = fit && natural > 0 && avail > 0 ? Math.max(0.45, Math.min(1, (avail - 8) / natural)) : 1
  const zoom = natural > 0 ? Math.min(1, 1000 / natural) : 1   // A4 landscape with margins is about 1000 CSS pixels wide

  if (isLoading) return <Loading />
  if (error || !data || !tree) return <ErrorBox error={error} />
  const { family } = data
  const open = (pid: string) => nav(`/parishioners/${pid}`)
  const headInTree = tree.headId ? tree.all.get(tree.headId) : null
  const headHasParentsInTree = !!(headInTree && (headInTree.fatherId || headInTree.motherId))
  const parentsNote = !headHasParentsInTree && (family.headFatherName?.trim() || family.headMotherName?.trim())
    ? `Parents of the head (not in this household): ${[family.headFatherName?.trim() && `father ${family.headFatherName.trim()}`, family.headMotherName?.trim() && `mother ${family.headMotherName.trim()}`].filter(Boolean).join(', ')}`
    : null
  const content = <TreeBody tree={tree} onOpen={open} parentsNote={parentsNote} />

  return (
    <>
      <Breadcrumbs sx={{ mb: 1 }}>
        <Link component={RouterLink} to="/families" underline="hover" color="inherit">Families</Link>
        <Link component={RouterLink} to={`/families/${family.id}`} underline="hover" color="inherit">{family.name}</Link>
        <Typography color="text.primary">Family tree</Typography>
      </Breadcrumbs>
      <PageHeader title={`${family.name} family`} subtitle={[family.familyNo ? `Family No. ${family.familyNo}` : null, family.ward, `${data.members.length} members`].filter(Boolean).join(' · ')}
        actions={<Button variant="outlined" startIcon={<Printer size={18} />} onClick={() => window.print()} disabled={!tree.main && tree.others.length === 0}>Print tree</Button>} />

      <Alert severity="info" sx={{ mb: 2 }}>
        The tree is worked out from the relationship and the father/mother names typed on each member. If someone is in the wrong place,
        correct that member's relation or parent names and the tree updates. A dashed line means the couple was worked out, not stated.
        Click a person to open their record.
      </Alert>
      {tree.headInferred && <Alert severity="warning" sx={{ mb: 2 }}>No head of family is marked on this family; the oldest suitable member is shown as the head.</Alert>}

      <Card sx={{ p: 2 }}>
        <Stack direction="row" sx={{ justifyContent: 'flex-end', mb: 1 }}>
          <ToggleButtonGroup size="small" exclusive value={fit ? 'fit' : 'full'} onChange={(_, v) => v && setFit(v === 'fit')} aria-label="Tree size">
            <ToggleButton value="fit"><Minimize2 size={15} style={{ marginRight: 6 }} />Fit to width</ToggleButton>
            <ToggleButton value="full"><Maximize2 size={15} style={{ marginRight: 6 }} />Full size</ToggleButton>
          </ToggleButtonGroup>
        </Stack>
        <div ref={holder} style={{ overflowX: 'auto' }}>
          <div ref={inner} style={{ zoom: screenZoom }}>{content}</div>
        </div>
        <Legend />
      </Card>

      {tree.loose.length > 0 && (
        <Card sx={{ p: 2, mt: 2 }}>
          <Typography sx={{ fontWeight: 700, mb: 0.5 }}>Not placed in the tree</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
            Nothing in the records says where these members belong. For a child or grandchild, type the father's or mother's name on the member; for a husband, wife, son-in-law or daughter-in-law, type the spouse's name on both people. The tree updates.
          </Typography>
          <Box className="ftree"><Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1.5 }}>{tree.loose.map((p) => <PersonCard key={p.id} p={p} headId={tree.headId} onOpen={open} />)}</Stack></Box>
        </Card>
      )}

      {/* Only this copy is printed: the app itself is hidden while printing. */}
      {createPortal(
        <>
          <style>{`@media print { @page { size: A4 landscape; margin: 10mm } #root { display: none !important } html, body { background: #fff !important } }`}</style>
          <div className="ftree-print">
            <div style={{ textAlign: 'center', marginBottom: '4mm', fontFamily: 'Segoe UI, Nirmala UI, Arial, sans-serif' }}>
              <div style={{ fontSize: '15pt', fontWeight: 700 }}>{family.name} family{family.nameMalayalam ? ` · ${family.nameMalayalam}` : ''}</div>
              <div style={{ fontSize: '9pt', color: '#444' }}>{[family.familyNo ? `Family No. ${family.familyNo}` : null, family.ward, new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })].filter(Boolean).join(' · ')}</div>
            </div>
            <div style={{ zoom }}>{content}</div>
            {tree.loose.length > 0 && <div style={{ marginTop: '6mm', fontSize: '9pt' }}>Not placed: {tree.loose.map((p) => p.name).join(', ')}</div>}
          </div>
        </>,
        document.body,
      )}
    </>
  )
}

function TreeBody({ tree, onOpen, parentsNote }: { tree: FamilyTree; onOpen: (id: string) => void; parentsNote: string | null }) {
  if (!tree.main && tree.others.length === 0) return <Typography color="text.secondary">This family has no members to show.</Typography>
  return (
    <div className="ftree" style={{ fontFamily: '"Plus Jakarta Sans Variable", "Segoe UI", "Nirmala UI", Arial, sans-serif' }}>
      {parentsNote && <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--ft-sub)', marginBottom: 8 }}>{parentsNote}</div>}
      {tree.main && <ul><UnitItem unit={tree.main} headId={tree.headId} onOpen={onOpen} /></ul>}
      {tree.others.length > 0 && (
        <>
          <div style={{ margin: '26px 0 8px', fontSize: 12, fontWeight: 700, color: 'var(--ft-sub)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
            Other branches in this household
          </div>
          <div style={{ display: 'flex', gap: 36, alignItems: 'flex-start', flexWrap: 'nowrap' }}>
            {tree.others.map((u) => <div key={u.people[0].id} className="ftree-branch"><ul><UnitItem unit={u} headId={tree.headId} onOpen={onOpen} /></ul></div>)}
          </div>
        </>
      )}
    </div>
  )
}

function UnitItem({ unit, headId, onOpen }: { unit: TreeUnit; headId: string | null; onOpen: (id: string) => void }) {
  return (
    <li>
      <div className="ft-unit">
        {unit.people.map((p, i) => (
          <Fragment key={p.id}>
            {i > 0 && <span className={`ft-couple${p.partnerInferred ? ' guessed' : ''}`} />}
            <PersonCard p={p} headId={headId} onOpen={onOpen} />
          </Fragment>
        ))}
      </div>
      {unit.children.length > 0 && <ul>{unit.children.map((c) => <UnitItem key={c.people[0].id} unit={c} headId={headId} onOpen={onOpen} />)}</ul>}
    </li>
  )
}

function PersonCard({ p, headId, onOpen }: { p: TreePerson; headId: string | null; onOpen: (id: string) => void }) {
  const gone = p.status !== 'Active'
  const born = p.dateOfBirth?.slice(0, 4)
  const age = p.status === 'Deceased' ? null : ageOf(p.dateOfBirth)
  const meta = [born ? `b. ${born}` : null, age !== null && age >= 0 ? `${age} yrs` : null].filter(Boolean).join(' · ')
  return (
    <button type="button" className={`fp fp-${p.gender === 'F' ? 'F' : 'M'}${p.id === headId ? ' fp-head' : ''}${gone ? ' fp-gone' : ''}`}
      onClick={() => onOpen(p.id)} title={`${p.name} — open record`}>
      <span className="fp-name">{p.status === 'Deceased' ? '† ' : ''}{p.name}</span>
      {p.nameMalayalam && <span className="fp-ml">{p.nameMalayalam}</span>}
      <span className="fp-sub">{p.label}</span>
      {meta && <span className="fp-meta">{meta}</span>}
      {gone && <span className="fp-tag">{GONE[p.status] ?? p.status}</span>}
    </button>
  )
}

function Legend() {
  const item = (c: string, t: string) => (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, mr: 2.5 }}>
      <Box sx={{ width: 12, height: 12, borderRadius: '4px', background: c }} /><Typography variant="caption" color="text.secondary">{t}</Typography>
    </Box>
  )
  return (
    <Box sx={{ mt: 2, pt: 1.5, borderTop: 1, borderColor: 'divider' }}>
      {item('#4f7cff', 'Male')}{item('#e0577a', 'Female')}{item('#d9962b', 'Head of family')}
      <Typography variant="caption" color="text.secondary">Faded = deceased or moved away. † = deceased.</Typography>
    </Box>
  )
}
