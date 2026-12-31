import { DateInput } from './DateInput'
import { FamilyMembersInput } from './FamilyMembersInput'
import { useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Autocomplete, Box, Checkbox, FormControlLabel, Link, MenuItem, TextField, Typography } from '@mui/material'
import { api, qs } from '../api'
import { useDebounced } from '../hooks'
import { fmtDate, genderLabel, statusLabel } from '../format'
import { recordPath, useMeta, type FieldDef, type RecordData } from '../meta'

const MAL_FONT = '"Nirmala UI", "Noto Sans Malayalam", "Segoe UI", sans-serif'

/** Read-only display of a field value. */
/** `plain`: show a linked record as plain text — its name only, e.g. the family without the head in brackets — not as a link. */
export function FieldValue({ field, record, plain }: { field: FieldDef; record: RecordData; plain?: boolean }) {
  const meta = useMeta()
  const v = record[field.key]
  if (v === null || v === undefined || v === '') return <>—</>
  switch (field.type) {
    case 'Date': return <>{fmtDate(v as string)}</>
    case 'Bool': return <>{v ? 'Yes' : 'No'}</>
    case 'Sex': return <>{genderLabel(v as string)}</>
    case 'Reference': {
      const title = ((plain ? record[`${field.key}Name`] : null) as string | null) ?? (record[`${field.key}Title`] as string | null) ?? 'Linked record'
      const m = meta.data?.modules.find((x) => x.key === field.ref)
      return m && !plain ? <Link component={RouterLink} to={recordPath(m, v as string)} onClick={(e) => e.stopPropagation()}>{title}</Link> : <>{title}</>
    }
    case 'Select': return <>{statusLabel[v as string] ?? (v as string)}</>
    case 'Decimal': return <>{Number(v).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</>
    default: return field.malayalam ? <span style={{ fontFamily: MAL_FONT }}>{String(v)}</span> : <>{String(v)}</>
  }
}

interface InputProps {
  field: FieldDef
  /** put the cursor in this field when it appears (first field of a form) */
  autoFocus?: boolean
  value: unknown
  onChange: (v: unknown) => void
  error?: string
  /** Title of the currently linked record (for Reference fields). */
  refTitle?: string | null
  /** The whole form's values, for inputs that depend on another field (e.g. the members of the chosen family). */
  record?: Record<string, unknown>
  /**
   * For a link that may also be to someone outside the parish (e.g. the bride's family from another parish): typing a name
   * that is not in the list offers "Use …"; choosing it clears the link and passes the typed name here.
   */
  freeText?: { value: string | null; onChange: (text: string | null) => void }
}

/** Form input for any field type. Values: strings for text/date, numbers for numeric, boolean, or Guid string. */
export function FieldInput({ field, value, onChange, error, refTitle, autoFocus, record, freeText }: InputProps) {
  const common = {
    autoFocus,
    label: field.label,
    required: field.required,
    error: !!error,
    helperText: error ?? field.help ?? undefined,
    disabled: field.readOnly,
  }
  const str = value === null || value === undefined ? '' : String(value)
  if (field.input === 'familyMembers')
    return <FamilyMembersInput familyId={record?.familyId as string | null | undefined} value={value} onChange={onChange}
      label={field.label} required={field.required} error={!!error} helperText={error} disabled={field.readOnly} />
  const text = (v: string) => onChange(v === '' ? null : v)

  switch (field.type) {
    case 'Bool':
      return (
        <Box>
          <FormControlLabel control={<Checkbox checked={!!value} onChange={(e) => onChange(e.target.checked)} disabled={field.readOnly} />} label={field.label} />
          {error && <Typography variant="caption" color="error" sx={{ display: 'block' }}>{error}</Typography>}
        </Box>
      )
    case 'Date':
      return <DateInput {...common} value={str.slice(0, 10) || null} onChange={(v) => onChange(v)} />
    case 'Time':
      return <TextField {...common} type="time" value={str.slice(0, 5)} onChange={(e) => text(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
    case 'Integer':
    case 'Year':
    case 'Decimal':
      return (
        <TextField {...common} type="number" value={str}
          slotProps={{ htmlInput: { step: field.type === 'Decimal' ? '0.01' : '1', min: field.type === 'Year' ? 1800 : undefined, max: field.type === 'Year' ? 2100 : undefined } }}
          onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))} />
      )
    case 'Sex':
      return (
        <TextField {...common} select value={str} onChange={(e) => text(e.target.value)}>
          <MenuItem value="">—</MenuItem><MenuItem value="M">Male</MenuItem><MenuItem value="F">Female</MenuItem>
        </TextField>
      )
    case 'Select':
      if (field.allowOther) {
        return (
          <Autocomplete freeSolo options={field.options ?? []} value={str} disabled={field.readOnly}
            onInputChange={(_, v) => text(v)}
            renderInput={(p) => <TextField {...p} {...common} />} />
        )
      }
      return (
        <TextField {...common} select value={str} onChange={(e) => text(e.target.value)}>
          <MenuItem value="">—</MenuItem>
          {field.options?.map((o) => <MenuItem key={o} value={o}>{statusLabel[o] ?? o}</MenuItem>)}
        </TextField>
      )
    case 'Reference':
      return <ReferencePicker field={field} value={str || null} title={refTitle ?? null} onChange={onChange} common={common} freeText={freeText} />
    case 'LongText':
      return <TextField {...common} value={str} onChange={(e) => text(e.target.value)} multiline minRows={2}
        slotProps={{ htmlInput: { maxLength: field.maxLength ?? undefined, style: field.malayalam ? { fontFamily: MAL_FONT } : undefined } }} />
    default:
      return <TextField {...common} value={str} onChange={(e) => text(e.target.value)}
        type={field.type === 'Email' ? 'email' : field.type === 'Phone' ? 'tel' : 'text'}
        slotProps={{ htmlInput: { maxLength: field.maxLength ?? undefined, style: field.malayalam ? { fontFamily: MAL_FONT } : undefined } }} />
  }
}

interface Option { id: string; title: string; subtitle?: string | null; typed?: boolean }

function ReferencePicker({ field, value, title, onChange, common, freeText }: {
  field: FieldDef; value: string | null; title: string | null; onChange: (v: unknown) => void
  common: { label: string; required: boolean; error: boolean; helperText?: string; disabled: boolean }
  freeText?: InputProps['freeText']
}) {
  const [input, setInput] = useState('')
  const q = useDebounced(input, 250)
  const [selected, setSelected] = useState<Option | null>(
    value ? { id: value, title: title ?? '…' } : freeText?.value ? { id: '', title: freeText.value, typed: true } : null)
  const lookup = useQuery({
    queryKey: ['lookup', field.ref, q],
    queryFn: () => api.get<Option[]>(`/m/${field.ref}/lookup${qs({ q })}`),
    staleTime: 10_000,
  })
  const found = lookup.data ?? []
  const typed = input.trim()
  // "Use …": a name typed that is not in the list (someone from another parish)
  const offer: Option[] = freeText && typed && !found.some((o) => o.title.toLowerCase() === typed.toLowerCase())
    ? [{ id: `typed:${typed}`, title: typed, typed: true }] : []
  const options = [...(selected && !found.some((o) => o.id === selected.id) && !selected.typed ? [selected] : []), ...found, ...offer]
  return (
    <Autocomplete
      value={selected}
      options={options}
      getOptionLabel={(o) => o.title}
      renderOption={(props, o) => (
        <li {...props} key={o.id}>
          {o.typed ? <span>Use “<b>{o.title}</b>” <Typography component="span" variant="caption" color="text.secondary">(not in the list: another parish)</Typography></span> : o.title}
        </li>
      )}
      isOptionEqualToValue={(a, b) => a.id === b.id || (!!a.typed && !!b.typed && a.title === b.title)}
      filterOptions={(x) => x}
      loading={lookup.isFetching}
      disabled={common.disabled}
      onChange={(_, o) => {
        if (o?.typed) { setSelected({ id: '', title: o.title, typed: true }); onChange(null); freeText?.onChange(o.title); return }
        if (freeText && !o && selected?.typed) freeText.onChange(null)
        setSelected(o); onChange(o?.id ?? null)
      }}
      onInputChange={(_, v, reason) => { if (reason === 'input') setInput(v) }}
      renderInput={(p) => <TextField {...p} {...common} placeholder={freeText ? 'Type to search, or type a family from another parish…' : 'Type to search…'} />}
    />
  )
}
