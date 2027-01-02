import { setField } from '../exclusive'
import { Fragment, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Box, Button, Card, CardContent, Checkbox, Chip, FormControlLabel, MenuItem, Stack, Switch, TextField, Typography } from '@mui/material'
import { ApiError, api, qs, type FamilyDetail } from '../api'
import { ErrorBox, Loading, PageHeader } from '../components/common'
import { FieldInput } from '../components/fields'
import { useMeta, type FieldDef, type ModuleDef } from '../meta'
import { sections } from './ModuleRecord'
import { useFamilyPhone } from '../familyPhone'

/**
 * "New member" — the old system's +R form ("New Entry with Registers"): every member field, plus optional sections for
 * the Baptism, Confirmation, Holy Communion and Marriage registers and Religious members. Fill in what is known and leave
 * the rest blank. Each section's switch is on by default: a section with anything filled in becomes a register entry linked to
 * the member; empty sections are skipped; switched off, its date stays on the member only. Names, parents, dates and the family are copied from the member, never typed twice.
 * Used for both "Add member" (from a family) and "New member"; everything is saved together, or nothing.
 */

type Values = Record<string, unknown>

/**
 * A register section. Its fields are read from the register itself: every field of the register that can be edited,
 * except those it shares with the member (names, parents, gender, dates, house, the member link), which are copied from
 * the member's details and kept in step with them. So a field added to a register appears here by itself.
 */
interface SectionSpec {
  key: 'baptism' | 'confirmation' | 'communion' | 'betrothal' | 'marriage' | 'death' | 'religious'
  title: string
  register: string            // the register's name, for the switch
  module: string              // the register
  memberFields: string[]      // member fields shown in this section (saved on the member)
  copied: string[]            // register fields taken from the member (not asked again)
  couple?: 'marriage' | 'betrothal'   // two-party register: the other party's fields as "spouse…", the member's own extra ones as "self…"
  relabel?: Record<string, string>
}

// shared with the member, and this parish and diocese (the member belongs here): never typed again in a section
const PERSON = ['parishionerId', 'familyId', 'houseName', 'baptismName', 'gender', 'fatherName', 'motherName', 'dateOfBirth', 'dateOfBaptism', 'parish', 'diocese']
const SPECS: SectionSpec[] = [
  // the date of birth is asked here, first, then the date of baptism (both saved on the member)
  { key: 'baptism', title: 'Baptism', register: 'Baptism Register', module: 'baptisms', memberFields: ['dateOfBirth', 'baptismDate'],
    copied: [...PERSON, 'petName', 'dateOfConfirmation', 'dateOfHolyCommunion'] },
  { key: 'confirmation', title: 'Confirmation', register: 'Confirmation Register', module: 'confirmations', memberFields: ['confirmationDate'],
    copied: [...PERSON, 'civilName', 'dateOfConfirmation', 'placeOfBirth', 'placeOfBaptism'] },   // places come from the baptism entry
  { key: 'communion', title: 'First Holy Communion', register: 'Holy Communion Register', module: 'communions', memberFields: ['holyCommunionDate'],
    copied: [...PERSON, 'civilName', 'dateOfCommunion', 'dateOfConfirmation'] },
  // Betrothal is not on the member form (31 Dec 2026): betrothals are entered in the Betrothal Register.
  { key: 'marriage', title: 'Marriage', register: 'Marriage Register', module: 'marriages', memberFields: ['isMarried', 'marriageDate', 'spouseName', 'isDivorced'],
    copied: ['dateOfMarriage'], couple: 'marriage' },
  // The member's own "date of ordination / profession" is filled by the server from the two dates here.
  { key: 'religious', title: 'Priest / religious', register: 'Religious members list', module: 'religiousMembers', memberFields: [],
    copied: ['parishionerId', 'sortOrder'], relabel: { name: 'Religious name (if different)' } },
  { key: 'death', title: 'Death', register: 'Death Register', module: 'deaths', memberFields: [],
    copied: [...PERSON, 'civilName', 'spouseName', 'dateOfConfirmation', 'dateOfCommunion'] },
]

// In a two-party register: the member's own details that come from the member (the rest — e.g. parish — are asked for).
const SELF_COPIED = ['ParishionerId', 'FamilyId', 'HouseName', 'BaptismName', 'CivilName', 'FatherName', 'MotherName', 'Parish', 'Diocese', 'DateOfBirth', 'DateOfBaptism', 'DateOfConfirmation', 'DateOfCommunion']

/** "Groom house name" → "house name" (the register's groom label, as a template for spouse… / self… fields). */
const baseLabel = (label: string) => label.replace(/^Groom('s)?\s*/i, '').trim()

/** Every field of a section, from its register (see SectionSpec). */
function sectionFields(modules: ModuleDef[], spec: SectionSpec): FieldDef[] {
  const m = modules.find((x) => x.key === spec.module)
  if (!m) return []
  const editable = m.fields.filter((f) => !f.hidden && !f.readOnly)
  const plain = (f: FieldDef): FieldDef => ({ ...f, label: spec.relabel?.[f.key] ?? f.label, section: null, required: false })
  if (!spec.couple) return editable.filter((f) => !spec.copied.includes(f.key)).map(plain)
  const partner = spec.couple === 'marriage' ? 'Spouse' : 'Fiancé(e)'
  const own = editable.filter((f) => !/^(groom|bride)/.test(f.key) && !spec.copied.includes(f.key)).map(plain)
  const sides = editable.filter((f) => f.key.startsWith('groom'))
  const label = (who: string, f: FieldDef) => {
    const b = baseLabel(f.label)
    if (b.startsWith('(member)')) return `${who} (if a member)`
    if (b === 'family') return `${who}'s family`
    return `${who}: ${b}`
  }
  const spouse = sides
    .filter((f) => !(spec.couple === 'marriage' && f.key === 'groomCivilName'))   // the spouse's name is the member's "spouse's name"
    .map((f) => ({ ...plain(f), key: `spouse${f.key.slice(5)}`, label: label(partner, f) }))
  const self = sides.filter((f) => !SELF_COPIED.includes(f.key.slice(5)))
    .map((f) => ({ ...plain(f), key: `self${f.key.slice(5)}`, label: label('This member', f) }))
  // Marriage: the ceremony's place, minister, witnesses and remarks come after the spouse's details, at the end of the section
  const LAST = ['placeOfMarriage', 'witness1', 'witness2', 'blessedBy', 'remarks']
  const last = spec.couple === 'marriage' ? own.filter((f) => LAST.includes(f.key)).sort((x, y) => LAST.indexOf(x.key) - LAST.indexOf(y.key)) : []
  return [...own.filter((f) => !last.includes(f)), ...spouse, ...self, ...last]
}

const blank = (v: unknown) => v === null || v === undefined || v === '' || v === false

/** The member and their existing register entries (for Edit member); a marriage's other party comes as "spouse…". */
type Loaded = { member: Values } & Partial<Record<SectionSpec['key'], Values>>

/** New member, or (with `edit`) Edit member: the same form, filled in from the member and their register entries. */
export default function MemberEntryPage({ edit = false }: { edit?: boolean }) {
  const meta = useMeta()
  const { id } = useParams()
  const loaded = useQuery({
    queryKey: ['member-with-registers', id],
    queryFn: () => api.get<Loaded>(`/members/${id}/with-registers`),
    enabled: edit && !!id, gcTime: 0,
  })
  if (meta.isLoading || (edit && loaded.isLoading)) return <Loading />
  if (edit && (loaded.error || !loaded.data)) return <ErrorBox error={loaded.error ?? new Error('The member was not found.')} />
  const modules = meta.data?.modules ?? []
  const member = modules.find((m) => m.key === 'parishioners')
  if (!member) return <ErrorBox error={meta.error ?? new Error('The member register is not available.')} />
  return <MemberEntry key={id ?? 'new'} member={member} modules={modules} editId={edit ? id : undefined} loaded={edit ? loaded.data : undefined} />
}

function MemberEntry({ member, modules, editId, loaded }: { member: ModuleDef; modules: ModuleDef[]; editId?: string; loaded?: Loaded }) {
  const isEdit = !!editId
  const nav = useNavigate()
  const qc = useQueryClient()
  const [sp] = useSearchParams()
  // Not on the New member form (they can still be set on Edit member): name in Malayalam, head of family, represents family,
  // parish duties, death details. The member's ordination date is filled from the Priest / religious section.
  // On Edit they are shown (head of family …), except death details, which the Death section records; removed fields (hidden) never are, but are sent back unchanged.
  const NOT_ON_NEW_FORM = isEdit ? ['ordinationDate', 'deathDetails'] : ['nameMalayalam', 'isFamilyHead', 'representsFamily', 'parishDuties', 'deathDetails', 'ordinationDate']
  const sectionMemberKeys = new Set([...SPECS.flatMap((s) => s.memberFields), ...NOT_ON_NEW_FORM])
  const memberFields = member.fields.filter((f) => !f.readOnly && !f.hidden && !sectionMemberKeys.has(f.key))
  const allMemberFields = member.fields.filter((f) => !f.readOnly)

  // Pre-filled from the link, e.g. Add member on a family page: ?familyId=…&familyIdTitle=…
  const [m, setM] = useState<Values>(() => {
    if (loaded) return { ...loaded.member }
    const v: Values = { status: 'Active' }
    for (const f of member.fields) {
      const x = sp.get(f.key)
      if (x !== null) v[f.key] = x
      const t = sp.get(`${f.key}Title`)
      if (t !== null) v[`${f.key}Title`] = t
    }
    return v
  })
  // Phone No. follows the chosen family's phone when it is empty
  useFamilyPhone(m, (phone) => setM((x) => ({ ...x, phone })))
  // Edit: each section starts with that register entry's details
  const fieldsOf = Object.fromEntries(SPECS.map((s) => [s.key, sectionFields(modules, s)])) as Record<SectionSpec['key'], FieldDef[]>
  const [sec, setSec] = useState<Record<string, Values>>(() => Object.fromEntries(SPECS.filter((s) => loaded?.[s.key])
    .map((s) => [s.key, Object.fromEntries(fieldsOf[s.key].map((f) => [f.key, loaded![s.key]![f.key] ?? null]))])))
  const existing = (key: SectionSpec['key']) => loaded?.[key]
  // On by default: a switched-on section becomes a register entry when anything in it is filled (its date or a detail);
  // empty sections are skipped. Switch one off to keep its date on the member only.
  const [on, setOn] = useState<Record<string, boolean>>(() => Object.fromEntries(SPECS.map((s) => [s.key, true])))

  const setSecValue = (s: string, k: string, v: unknown) => {
    setSec((x) => ({ ...x, [s]: { ...(x[s] ?? {}), [k]: v } }))
    if (!blank(v)) setOn((o) => (o[s] ? o : { ...o, [s]: true }))   // typing a register detail switches the section on
  }

  // Marriage: is the spouse a member of this parish? Then the spouse is chosen as a family, then one of that family's
  // members (so the two always agree) and their details are filled in; otherwise the family and name are typed.
  const [spouseInParish, setSpouseInParish] = useState(() => !!(loaded?.marriage?.spouseParishionerId || loaded?.marriage?.spouseFamilyId))
  const spouseFamilyId = (sec.marriage?.spouseFamilyId as string | null) ?? null
  const spouseFamily = useQuery({
    queryKey: ['family', spouseFamilyId],
    queryFn: () => api.get<FamilyDetail>(`/families/${spouseFamilyId}`),
    enabled: spouseInParish && !!spouseFamilyId,
  })
  const spouseKeys = new Set(fieldsOf.marriage.map((f) => f.key))
  const spouseFill = useRef(0)   // a later choice (or unticking) wins over an earlier one still loading
  async function fillSpouse(q: { parishionerId?: string; familyId?: string }) {
    const ticket = ++spouseFill.current
    try {
      const data = await api.get<Record<string, unknown>>(`/prefill/marriages${qs({ ...q, side: 'groom' })}`)
      if (ticket !== spouseFill.current) return
      setSec((x) => {
        const next = { ...(x.marriage ?? {}) }
        for (const [k, v] of Object.entries(data)) {
          if (!k.startsWith('groom') || /(ParishionerId|FamilyId|CivilName)$/.test(k)) continue
          const key = `spouse${k.slice(5)}`
          if (spouseKeys.has(key) && v !== null && v !== undefined && v !== '') next[key] = v
        }
        return { ...x, marriage: next }
      })
      if (q.parishionerId && typeof data.groomCivilName === 'string') setM((x) => ({ ...x, spouseName: data.groomCivilName }))
    } catch { /* the choice alone is kept */ }
  }
  /** Empties the spouse's details (all of them, or all but the family and house name), and the spouse's name. */
  const clearSpouse = (keepFamily: boolean) => {
    spouseFill.current++
    setSec((x) => {
      const next = { ...(x.marriage ?? {}) }
      for (const k of spouseKeys) if (k.startsWith('spouse') && !(keepFamily && (k === 'spouseFamilyId' || k === 'spouseHouseName'))) next[k] = null
      return { ...x, marriage: next }
    })
    setM((x) => ({ ...x, spouseName: null }))
  }
  // A new family (or none) empties what the previous choice filled in; then the new family's house name is filled.
  const chooseSpouseFamily = (v: unknown) => {
    const fid = typeof v === 'string' && v ? v : null
    clearSpouse(false)
    setSec((x) => ({ ...x, marriage: { ...(x.marriage ?? {}), spouseFamilyId: fid } }))
    if (fid) { setOn((o) => ({ ...o, marriage: true })); void fillSpouse({ familyId: fid }) }
  }
  const chooseSpouse = (pid: string) => {
    clearSpouse(true)
    setSecValue('marriage', 'spouseParishionerId', pid || null)
    if (pid) void fillSpouse({ parishionerId: pid })
  }
  // Unticking empties the chosen family, member and everything filled in from them, ready to type another parish's spouse.
  const toggleSpouseInParish = (yes: boolean) => {
    setSpouseInParish(yes)
    if (!yes) clearSpouse(false)
  }

  const save = useMutation({
    mutationFn: () => {
      const body: Record<string, unknown> = {
        member: Object.fromEntries(allMemberFields.map((f) => [f.key, m[f.key] ?? null])),
      }
      for (const s of SPECS) {
        if (!on[s.key]) continue
        // an existing entry gets all its section details (a cleared detail is saved as cleared); a new one only what is filled in
        const own = existing(s.key)
          ? Object.fromEntries(Object.entries(sec[s.key] ?? {}).map(([k, v]) => [k, v === '' ? null : v]))
          : Object.fromEntries(Object.entries(sec[s.key] ?? {}).filter(([, v]) => !blank(v)))
        const dated = s.memberFields.some((k) => k.endsWith('Date') && !blank(m[k]))
        if (existing(s.key) || Object.keys(own).length > 0 || dated) body[s.key] = own
      }
      return isEdit
        ? api.put<{ id: string; notes?: string[] }>(`/members/${editId}/with-registers`, body)
        : api.post<{ id: string; notes?: string[] }>('/members/with-registers', body)
    },
    onSuccess: (res) => {
      for (const k of ['m', 'family', 'families', 'stats', 'lookup', 'completeness', 'calendar', 'parishioner']) qc.invalidateQueries({ queryKey: [k] })
      if (res.notes?.length) window.dispatchEvent(new CustomEvent('app-notify', { detail: res.notes }))
  const back = sp.get('returnTo')
      nav(back && back.startsWith('/') ? back : `/parishioners/${res.id}`, { replace: true })
    },
  })
  const errors = save.error instanceof ApiError ? save.error.fieldErrors : {}
  const generalErrors = Object.entries(errors).filter(([k]) => k.endsWith('._'))

  const grid = { display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' } }
  const wide = (f: FieldDef) => (f.wide || f.type === 'LongText' ? { gridColumn: '1 / -1' } : undefined)
  // "Needs attention" ticked: the Notes box is highlighted (and focused when ticked) so the reason gets written down
  const flagNotes = !!m.needsAttention
  const onMemberChange = (f: FieldDef, v: unknown) => {
    setM((x) => setField(x, f.key, v))
    if (f.key === 'needsAttention' && v === true)
      window.setTimeout(() => {
        const box = document.querySelector<HTMLElement>('[data-member-field="notes"]')
        box?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        box?.querySelector<HTMLElement>('textarea')?.focus({ preventScroll: true })
      }, 60)
  }
  const memberInput = (f: FieldDef, autoFocus = false) => {
    const flagged = f.key === 'notes' && flagNotes
    return (
      <Box key={f.key} data-member-field={f.key} sx={{
        ...wide(f), borderRadius: '12px', transition: 'box-shadow .25s ease, background-color .25s ease',
        // a gentle highlight in the theme's accent (not a warning colour)
        ...(flagged && { p: 1, bgcolor: 'rgba(var(--accent-rgb), 0.07)', boxShadow: '0 0 0 1px rgba(var(--accent-rgb), 0.35)' }),
      }}>
        <FieldInput field={f} value={m[f.key]} error={errors[f.key]?.[0]} autoFocus={autoFocus}
          refTitle={m[`${f.key}Title`] as string | null} onChange={(v) => onMemberChange(f, v)} />
      </Box>
    )
  }
  /** The marriage section's top row: Married and Divorced together on the left, Registration No. in the middle, the date on the right. */
  const marriageTop = (own: FieldDef[], fields: FieldDef[]) => {
    const pick = (k: string) => own.find((f) => f.key === k)
    const reg = fields.find((f) => f.key === 'registrationNo')
    const married = pick('isMarried'), divorced = pick('isDivorced'), date = pick('marriageDate')
    return (
      <>
        <Stack direction="row" sx={{ alignItems: 'center', gap: 3, '& > *': { flex: '0 0 auto' } }}>
          {married && memberInput(married)}
          {divorced && memberInput(divorced)}
        </Stack>
        {reg ? (
          <Box>
            <FieldInput field={reg} value={sec.marriage?.registrationNo} error={errors['marriage.registrationNo']?.[0]}
              onChange={(v) => setSecValue('marriage', 'registrationNo', v)} />
          </Box>
        ) : <Box />}
        {date ? memberInput(date) : <Box />}
        {own.filter((f) => !['isMarried', 'isDivorced', 'marriageDate', 'spouseName'].includes(f.key)).map((f) => memberInput(f))}
      </>
    )
  }
  /** The marriage section's register fields, with the spouse's family and name chosen or typed (see spouseInParish). */
  const marriageLayout = (fields: FieldDef[]): { f?: FieldDef; node?: ReactNode }[] => {
    const first = fields.findIndex((f) => f.key.startsWith('spouse'))
    if (first < 0) return fields.map((f) => ({ f }))
    const before = fields.slice(0, first).filter((f) => !f.key.startsWith('spouse') && f.key !== 'registrationNo')   // the No. is in the top row
    const rest = fields.slice(first).filter((f) => !['spouseFamilyId', 'spouseParishionerId', 'spouseHouseName'].includes(f.key))   // the house name comes from the chosen family, or is typed in the block
    const full = { gridColumn: '1 / -1' }
    const famField = fields.find((f) => f.key === 'spouseFamilyId')
    const houseField = fields.find((f) => f.key === 'spouseHouseName')
    const nameField = member.fields.find((f) => f.key === 'spouseName')
    const familyMembers = (spouseFamily.data?.members ?? []).filter((x) => x.id !== editId)
    const chosen = (sec.marriage?.spouseParishionerId as string | null) ?? ''
    const block: { node: ReactNode }[] = [
      { node: (
        <Box sx={full}>
          <FormControlLabel control={<Checkbox checked={spouseInParish} onChange={(e) => toggleSpouseInParish(e.target.checked)} />}
            label={<Typography variant="body2" sx={{ fontWeight: 600 }}>The spouse is a member of this parish</Typography>} />
        </Box>
      ) },
      ...(spouseInParish
        ? [
            { node: famField && (
              <Box>
                <FieldInput field={{ ...famField, label: "Spouse's family" }} value={spouseFamilyId}
                  refTitle={(loaded?.marriage?.spouseFamilyIdTitle as string | null) ?? null}
                  error={errors['marriage.spouseFamilyId']?.[0]} onChange={chooseSpouseFamily} />
              </Box>
            ) },
            { node: (
              <Box>
                <TextField select fullWidth size="small" label="Spouse" value={familyMembers.some((x) => x.id === chosen) ? chosen : ''}
                  disabled={!spouseFamilyId} onChange={(e) => chooseSpouse(e.target.value)}
                  helperText={!spouseFamilyId ? 'Choose the family first.' : spouseFamily.isLoading ? 'Loading the family…' : familyMembers.length === 0 ? 'No members in this family.' : 'Their details are filled in below.'}>
                  <MenuItem value=""><em>—</em></MenuItem>
                  {familyMembers.map((x) => (
                    <MenuItem key={x.id} value={x.id}>{x.name}{x.familyPosition ? ` · ${x.familyPosition}` : ''}</MenuItem>
                  ))}
                </TextField>
              </Box>
            ) },
          ]
        : [
            { node: houseField && (
              <Box>
                <FieldInput field={{ ...houseField, label: "Spouse's family (house name)" }} value={sec.marriage?.spouseHouseName}
                  error={errors['marriage.spouseHouseName']?.[0]} onChange={(v) => setSecValue('marriage', 'spouseHouseName', v)} />
              </Box>
            ) },
            { node: nameField && memberInput({ ...nameField, label: 'Spouse name' }) },
          ]),
    ]
    return [...before.map((f) => ({ f })), ...block, ...rest.map((f) => ({ f }))]
  }
  const back = sp.get('returnTo')

  return (
    <>
      <PageHeader title={isEdit ? `Edit: ${String(loaded?.member.name ?? 'member')}` : 'New member'}
        subtitle={isEdit
          ? 'All of the member’s details, and their register entries. Saving updates the member and those entries together, so every certificate printed from them shows the change.'
          : 'Fill in what is known and leave the rest blank. Register sections that are switched on are added to those registers and linked to this member.'} />

      <Box component="form" onSubmit={(e) => { e.preventDefault(); save.mutate() }}>
        {save.error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {Object.keys(errors).length ? 'Please correct the highlighted fields. Nothing has been saved yet.' : save.error.message}
            {generalErrors.map(([k, v]) => <div key={k}>{v[0]}</div>)}
          </Alert>
        )}

        <Card sx={{ mb: 2.5 }}>
          <CardContent>
            {sections(memberFields).map((s, i) => (
              <Fragment key={i}>
                {s.title && <Typography variant="overline" color="text.secondary" sx={{ display: 'block', mt: i ? 2.5 : 0, mb: 1 }}>{s.title}</Typography>}
                <Box sx={grid}>{s.fields.map((f) => memberInput(f, f === memberFields[0]))}</Box>
              </Fragment>
            ))}
          </CardContent>
        </Card>

        {SPECS.map((s) => {
          const fields = fieldsOf[s.key]
          const own = s.memberFields.map((k) => member.fields.find((f) => f.key === k)).filter((f): f is FieldDef => !!f)
          const isOn = !!on[s.key]
          return (
            <Card key={s.key} sx={{ mb: 2.5, borderLeft: isOn ? '4px solid rgb(var(--accent-rgb))' : undefined }}>
              <CardContent>
                <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, mb: 1.5 }}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{s.title}</Typography>
                  {existing(s.key)
                    ? <Chip color="primary" variant="outlined" label={`${s.register}${existing(s.key)!.registrationNo ? ` · No. ${String(existing(s.key)!.registrationNo)}` : ''} — updated when you save`} />
                    : (
                      <FormControlLabel sx={{ m: 0 }} labelPlacement="start"
                        control={<Switch checked={isOn} onChange={(e) => setOn((o) => ({ ...o, [s.key]: e.target.checked }))} />}
                        label={<Typography variant="body2" color={isOn ? 'primary' : 'text.secondary'} sx={{ fontWeight: 600 }}>Add to the {s.register}</Typography>} />
                    )}
                </Stack>
                <Box sx={grid}>
                  {s.key === 'marriage' ? marriageTop(own, fields) : own.map((f) => memberInput(f))}
                  {(s.key === 'marriage' ? marriageLayout(fields) : fields.map((f): { f?: FieldDef; node?: ReactNode } => ({ f }))).map(({ f, node }, i) => node
                    ? <Fragment key={`n${i}`}>{node}</Fragment>
                    : (
                      <Box key={f!.key} sx={wide(f!)}>
                        <FieldInput field={f!} value={sec[s.key]?.[f!.key]} error={errors[`${s.key}.${f!.key}`]?.[0]}
                          onChange={(v) => setSecValue(s.key, f!.key, v)} />
                      </Box>
                    ))}
                </Box>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.25 }}>
                  {s.key === 'death' && !existing(s.key) && 'Saving a death entry marks this member as deceased. '}
                  {existing(s.key)
                    ? `These are the details of this member's ${s.register} entry; changes are saved in it. Names, parents and dates follow the member's details above.`
                    : isOn
                    ? `If anything here is filled in, a ${s.register} entry is created for this member${s.key === 'religious' ? '' : ' (its registration No. can be typed here or added later)'}; left empty, nothing is added. Names, parents, dates, the parish and the diocese come from the member's details and Parish settings.`
                    : own.length === 0
                      ? `Switched off: nothing is added to the ${s.register}.`
                      : `Switched off: the ${own.length > 1 ? 'details above are' : 'date is'} saved on the member only, with no ${s.register} entry.`}
                </Typography>
              </CardContent>
            </Card>
          )
        })}

        <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end', mb: 4 }}>
          <Button onClick={() => (back && back.startsWith('/') ? nav(back) : nav(-1))} disabled={save.isPending}>Cancel</Button>
          <Button type="submit" variant="contained" size="large" disabled={save.isPending}>{save.isPending ? 'Saving…' : isEdit ? 'Save changes' : 'Save member'}</Button>
        </Stack>
      </Box>
    </>
  )
}
