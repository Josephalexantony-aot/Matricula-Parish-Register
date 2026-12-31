import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Autocomplete, Box, Button, Chip, Stack, TextField, Typography } from '@mui/material'
import { UserPlus } from 'lucide-react'
import { api, type FamilyDetail } from '../api'

/** "name, name" (also older free text on several lines) → names. */
const split = (v: unknown) => (typeof v === 'string' ? v.split(/\s*(?:,|;|\n)\s*/).map((s) => s.trim()).filter(Boolean) : [])

/**
 * Members of a family, picked from a list (e.g. Family tomb → Members to be buried): the members of the family chosen in
 * the same form are offered; each one picked shows as a chip at the top, and several can be added. Someone who is not in
 * the family's members list is added in the box below it; their chips are in a different colour (amber).
 * Stored as "name, name", so older free-text entries show as chips too.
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
  const isMember = (name: string) => members.some((m) => m.name.trim().toLowerCase() === name.trim().toLowerCase())
  const [other, setOther] = useState('')
  const save = (list: string[]) => onChange(list.length ? list.map((s) => s.trim()).filter(Boolean).join(', ') : null)
  const addOther = () => {
    const n = other.trim().replace(/,/g, ' ')
    if (!n) return
    if (!names.some((x) => x.toLowerCase() === n.toLowerCase())) save([...names, n])
    setOther('')
  }
  const note = (name: string) => {
    const m = members.find((x) => x.name === name)
    return m ? [m.familyPosition, m.status === 'Deceased' ? 'deceased' : null].filter(Boolean).join(' · ') : ''
  }

  return (
    <Box>
    <Autocomplete multiple freeSolo disableCloseOnSelect filterSelectedOptions disabled={disabled}
      options={options} value={names} loading={family.isLoading}
      onChange={(_, v) => save(v as string[])}
      renderValue={(vals, getItemProps) => vals.map((name, index) => {
        const { key, ...props } = getItemProps({ index })
        // family members: blue outline; someone not in the family's list: amber
        return isMember(name) || family.isLoading
          ? <Chip key={key} size="small" color="primary" variant="outlined" label={name} {...props} />
          : <Chip key={key} size="small" color="warning" label={name} title="Not in the family's members list" {...props} />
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
          helperText={helperText ?? (familyId ? 'Click a member to add them; several can be added.' : 'Choose the family above to list its members.')} />
      )} />
      {/* someone who is not in the family's members list */}
      <Stack direction="row" spacing={1} sx={{ mt: 1.25, alignItems: 'flex-start' }}>
        <TextField size="small" fullWidth label="Add someone not in the family" value={other} disabled={disabled}
          onChange={(e) => setOther(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addOther() } }}
          helperText="e.g. a relative buried in this tomb who is not a member of the family; shown in amber" />
        <Button variant="outlined" startIcon={<UserPlus size={16} />} onClick={addOther} disabled={disabled || !other.trim()} sx={{ flexShrink: 0, mt: '2px' }}>Add</Button>
      </Stack>
    </Box>
  )
}
