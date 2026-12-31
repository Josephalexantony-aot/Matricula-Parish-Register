import { Autocomplete, TextField } from '@mui/material'

// The names typed as the signer of certificates on this computer, most recent first, offered to choose from next time.
const KEY = 'cdms.signers'
export function rememberedSigners(): string[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [] } catch { return [] }
}
export function rememberSigner(name: string | null | undefined) {
  const n = name?.trim()
  if (!n) return
  localStorage.setItem(KEY, JSON.stringify([n, ...rememberedSigners().filter((x) => x.toLowerCase() !== n.toLowerCase())].slice(0, 8)))
}

/**
 * The name printed above "Vicar" / "Asst. Vicar". Not filled in beforehand: type it, or choose a name typed on an earlier
 * certificate (remembered on this computer).
 */
export function SignerInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const names = rememberedSigners()
  return (
    <Autocomplete freeSolo options={names} value={value} inputValue={value}
      onInputChange={(_, v) => onChange(v)} onChange={(_, v) => onChange(v ?? '')}
      renderInput={(p) => (
        <TextField {...p} label={label}
          helperText={names.length ? 'Printed above the signature line. Type a name, or choose one used before.' : 'Printed above the signature line. Type the name; it is remembered for next time.'} />
      )} />
  )
}
