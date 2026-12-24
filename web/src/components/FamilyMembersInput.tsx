import { useQuery } from '@tanstack/react-query'
import { Autocomplete, Chip, TextField, Typography } from '@mui/material'
import { api, type FamilyDetail } from '../api'

/** "name, name" (also older free text on several lines) → names. */
const split = (v: unknown) => (typeof v === 'string' ? v.split(/\s*(?:,|;|\n)\s*/).map((s) => s.trim()).filter(Boolean) : [])

/**
 * Members of a family, picked from a list (e.g. Family tomb → Members to be buried): the members of the family chosen in
 * the same form are offered; each one picked shows as a chip at the top, and several can be added. A name can also be
 * typed (Enter). Stored as "name, name", so older free-text entries show as chips too.
 */
export function FamilyMembersInput({ familyId, value, onChange, label, error, helperText, required, disabled }: {
  familyId: string | null | undefined; value: unknown; onChange: (v: string | null) => void
  label: string; error?: boolean; helperText?: string; required?: boolean; disabled?: boolean
}) {
  const family = useQuery({
    queryKey: ['family', familyId],
    queryFn: () => api.get<FamilyDetail>(`/families/${familyId}`),
    enabled: !!familyId,
  })
  const names = split(value)
  const members = family.data?.members ?? []
  const options = members.map((m) => m.name)
  const note = (name: string) => {
    const m = members.find((x) => x.name === name)
    return m ? [m.familyPosition, m.status === 'Deceased' ? 'deceased' : null].filter(Boolean).join(' · ') : ''
  }

  return (
    <Autocomplete multiple freeSolo disableCloseOnSelect filterSelectedOptions disabled={disabled}
      options={options} value={names} loading={family.isLoading}
      onChange={(_, v) => onChange(v.length ? (v as string[]).map((s) => s.trim()).filter(Boolean).join(', ') : null)}
      renderValue={(vals, getItemProps) => vals.map((name, index) => {
        const { key, ...props } = getItemProps({ index })
        return <Chip key={key} size="small" color="primary" variant="outlined" label={name} {...props} />
      })}
      renderOption={(props, name) => {
        const { key, ...rest } = props as typeof props & { key: string }
        return (
          <li key={key} {...rest} style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
            <span>{name}</span>
            <Typography component="span" variant="caption" color="text.secondary">{note(name)}</Typography>
          </li>
        )
      }}
      renderInput={(p) => (
        <TextField {...p} label={label} required={required} error={error}
          placeholder={names.length ? '' : familyId ? 'Choose members…' : 'Choose the family first'}
          helperText={helperText ?? (familyId ? 'Click a member to add them; several can be added. A name can also be typed (Enter).' : 'Choose the family above to list its members.')} />
      )} />
  )
}
