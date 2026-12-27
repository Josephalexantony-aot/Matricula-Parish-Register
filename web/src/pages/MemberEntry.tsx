import { setField } from '../exclusive'
import { Fragment, useState } from 'react'
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Alert, Box, Breadcrumbs, Button, Card, CardContent, FormControlLabel, Link, Stack, Switch, Typography } from '@mui/material'
import { ApiError, api } from '../api'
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
 * Used for both "Add member" (from a family) and "New parishioner"; everything is saved together, or nothing.
 */

type Values = Record<string, unknown>

/** A register section: which member date belongs to it, and which of the register's own fields it shows. */
interface SectionSpec {
  key: 'baptism' | 'confirmation' | 'communion' | 'marriage' | 'religious'
  title: string
  register: string            // the register's name, for the switch
  module: string              // module the field definitions come from
  memberFields: string[]      // member fields shown in this section (saved on the member)
  fields: string[]            // the register's own fields
  relabel?: Record<string, string>
}

const SPECS: SectionSpec[] = [
  { key: 'baptism', title: 'Baptism', register: 'Baptism Register', module: 'baptisms', memberFields: ['baptismDate'],
    fields: ['registrationNo', 'placeOfBirth', 'baptisedAt', 'baptisedBy', 'godfather', 'godmother', 'remarks'] },
  { key: 'confirmation', title: 'Confirmation', register: 'Confirmation Register', module: 'confirmations', memberFields: ['confirmationDate'],
    fields: ['registrationNo', 'placeOfConfirmation', 'minister'] },
  { key: 'communion', title: 'First Holy Communion', register: 'Holy Communion Register', module: 'communions', memberFields: ['holyCommunionDate'],
    fields: ['registrationNo', 'placeOfCommunion', 'minister', 'remarks'] },
  { key: 'marriage', title: 'Marriage', register: 'Marriage Register', module: 'marriages', memberFields: ['isMarried', 'marriageDate', 'spouseName', 'isDivorced'],
    // the spouse's details use the register's groom fields, relabelled (the server files them as groom or bride by gender)
    fields: ['registrationNo', 'placeOfMarriage', 'blessedBy', 'witness1', 'witness2',
      'spouseHouseName', 'spouseBaptismName', 'spouseFatherName', 'spouseMotherName', 'spouseParish', 'spouseDiocese', 'spouseDateOfBirth', 'spouseDateOfBaptism', 'remarks'] },
  // The member's own "date of ordination / profession" is filled by the server from the two dates here.
  { key: 'religious', title: 'Priest / religious', register: 'Religious members list', module: 'religiousMembers', memberFields: [],
    fields: ['name', 'category', 'congregation', 'ordinationDate', 'professionDate'],
    relabel: { name: 'Religious name (if different)' } },
]

const SPOUSE_LABELS: Record<string, string> = {
  HouseName: 'Spouse: house name', BaptismName: 'Spouse: baptism name', FatherName: 'Spouse: name of father', MotherName: 'Spouse: name of mother',
  Parish: 'Spouse: parish', Diocese: 'Spouse: diocese', DateOfBirth: 'Spouse: date of birth', DateOfBaptism: 'Spouse: date of baptism',
}

/** The field definition for a section field, taken from its register (so labels, types and lists match that register). */
function sectionField(modules: ModuleDef[], spec: SectionSpec, key: string): FieldDef | undefined {
  const m = modules.find((x) => x.key === spec.module)
  if (!m) return undefined
  if (key.startsWith('spouse')) {
    const rest = key.slice('spouse'.length)
    const f = m.fields.find((x) => x.key === `groom${rest}`)
    return f && { ...f, key, label: SPOUSE_LABELS[rest] ?? f.label, section: null, required: false }
  }
  const f = m.fields.find((x) => x.key === key)
  return f && { ...f, label: spec.relabel?.[key] ?? f.label, section: null, required: false }
}

const blank = (v: unknown) => v === null || v === undefined || v === '' || v === false

export default function MemberEntryPage() {
  const meta = useMeta()
  if (meta.isLoading) return <Loading />
  const modules = meta.data?.modules ?? []
  const member = modules.find((m) => m.key === 'parishioners')
  if (!member) return <ErrorBox error={meta.error ?? new Error('The member register is not available.')} />
  return <MemberEntry member={member} modules={modules} />
}

function MemberEntry({ member, modules }: { member: ModuleDef; modules: ModuleDef[] }) {
  const nav = useNavigate()
  const qc = useQueryClient()
  const [sp] = useSearchParams()
  // Not on the New member form (they can still be set on Edit member): name in Malayalam, head of family, represents family,
  // parish duties, death details. The member's ordination date is filled from the Priest / religious section.
  const NOT_ON_NEW_FORM = ['nameMalayalam', 'isFamilyHead', 'representsFamily', 'parishDuties', 'deathDetails', 'ordinationDate']
  const sectionMemberKeys = new Set([...SPECS.flatMap((s) => s.memberFields), ...NOT_ON_NEW_FORM])
  const memberFields = member.fields.filter((f) => !f.readOnly && !sectionMemberKeys.has(f.key))
  const allMemberFields = member.fields.filter((f) => !f.readOnly)

  // Pre-filled from the link, e.g. Add member on a family page: ?familyId=…&familyIdTitle=…
  const [m, setM] = useState<Values>(() => {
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
  const [sec, setSec] = useState<Record<string, Values>>({})
  // On by default: a switched-on section becomes a register entry when anything in it is filled (its date or a detail);
  // empty sections are skipped. Switch one off to keep its date on the member only.
  const [on, setOn] = useState<Record<string, boolean>>(() => Object.fromEntries(SPECS.map((s) => [s.key, true])))

  const setSecValue = (s: string, k: string, v: unknown) => {
    setSec((x) => ({ ...x, [s]: { ...(x[s] ?? {}), [k]: v } }))
    if (!blank(v)) setOn((o) => (o[s] ? o : { ...o, [s]: true }))   // typing a register detail switches the section on
  }

  const save = useMutation({
    mutationFn: () => {
      const body: Record<string, unknown> = {
        member: Object.fromEntries(allMemberFields.map((f) => [f.key, m[f.key] ?? null])),
      }
      for (const s of SPECS) {
        if (!on[s.key]) continue
        const own = Object.fromEntries(Object.entries(sec[s.key] ?? {}).filter(([, v]) => !blank(v)))
        const dated = s.memberFields.some((k) => k.endsWith('Date') && !blank(m[k]))
        if (Object.keys(own).length > 0 || dated) body[s.key] = own
      }
      return api.post<{ id: string; notes?: string[] }>('/members/with-registers', body)
    },
    onSuccess: (res) => {
      for (const k of ['m', 'family', 'families', 'stats', 'lookup', 'completeness', 'calendar']) qc.invalidateQueries({ queryKey: [k] })
      if (res.notes?.length) window.dispatchEvent(new CustomEvent('app-notify', { detail: res.notes }))
      const back = sp.get('returnTo')
      nav(back && back.startsWith('/') ? back : `/parishioners/${res.id}`, { replace: true })
    },
  })
  const errors = save.error instanceof ApiError ? save.error.fieldErrors : {}
  const generalErrors = Object.entries(errors).filter(([k]) => k.endsWith('._'))

  const grid = { display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' } }
  const wide = (f: FieldDef) => (f.wide || f.type === 'LongText' ? { gridColumn: '1 / -1' } : undefined)
  const memberInput = (f: FieldDef, autoFocus = false) => (
    <Box key={f.key} sx={wide(f)}>
      <FieldInput field={f} value={m[f.key]} error={errors[f.key]?.[0]} autoFocus={autoFocus}
        refTitle={m[`${f.key}Title`] as string | null} onChange={(v) => setM((x) => setField(x, f.key, v))} />
    </Box>
  )
  const back = sp.get('returnTo')

  return (
    <>
      <Breadcrumbs sx={{ mb: 1 }}>
        <Link component={RouterLink} to="/parishioners" underline="hover" color="inherit">Members</Link>
        <Typography color="text.primary">New member</Typography>
      </Breadcrumbs>
      <PageHeader title="New member"
        subtitle="Fill in what is known and leave the rest blank. Register sections that are switched on are added to those registers and linked to this member." />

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
          const fields = s.fields.map((k) => sectionField(modules, s, k)).filter((f): f is FieldDef => !!f)
          const own = s.memberFields.map((k) => member.fields.find((f) => f.key === k)).filter((f): f is FieldDef => !!f)
          const isOn = !!on[s.key]
          return (
            <Card key={s.key} sx={{ mb: 2.5, borderLeft: isOn ? '4px solid rgb(var(--accent-rgb))' : undefined }}>
              <CardContent>
                <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, mb: 1.5 }}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{s.title}</Typography>
                  <FormControlLabel sx={{ m: 0 }} labelPlacement="start"
                    control={<Switch checked={isOn} onChange={(e) => setOn((o) => ({ ...o, [s.key]: e.target.checked }))} />}
                    label={<Typography variant="body2" color={isOn ? 'primary' : 'text.secondary'} sx={{ fontWeight: 600 }}>Add to the {s.register}</Typography>} />
                </Stack>
                <Box sx={grid}>
                  {own.map((f) => memberInput(f))}
                  {fields.map((f) => (
                    <Box key={f.key} sx={wide(f)}>
                      <FieldInput field={f} value={sec[s.key]?.[f.key]} error={errors[`${s.key}.${f.key}`]?.[0]}
                        onChange={(v) => setSecValue(s.key, f.key, v)} />
                    </Box>
                  ))}
                </Box>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.25 }}>
                  {isOn
                    ? `If anything here is filled in, a ${s.register} entry is created for this member${s.key === 'religious' ? '' : ' (a registration No. is given automatically if left empty and a date is entered)'}; left empty, nothing is added. Names, parents and dates come from the member's details.`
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
          <Button type="submit" variant="contained" size="large" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save member'}</Button>
        </Stack>
      </Box>
    </>
  )
}
