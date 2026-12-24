import { useEffect, useRef, useState } from 'react'
import { IconButton, InputAdornment, TextField, type SxProps, type Theme } from '@mui/material'
import { CalendarDays } from 'lucide-react'

/** "2001-02-03" → "03-02-2001" ('' when empty or not a date). */
const toShown = (iso: string | null | undefined) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '')
  return m ? `${m[3]}-${m[2]}-${m[1]}` : ''
}

/** "03-02-2001" → "2001-02-03" when it is a real date, else null. */
const toIso = (shown: string): string | null => {
  const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(shown)
  if (!m) return null
  const [d, mo, y] = [+m[1], +m[2], +m[3]]
  const date = new Date(y, mo - 1, d)
  if (y < 1000 || date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null
  return `${m[3]}-${m[2]}-${m[1]}`
}

/** Digits typed → "DD-MM-YYYY" with the dashes put in while typing. */
const mask = (raw: string) => {
  const d = raw.replace(/\D/g, '').slice(0, 8)
  return d.length <= 2 ? d : d.length <= 4 ? `${d.slice(0, 2)}-${d.slice(2)}` : `${d.slice(0, 2)}-${d.slice(2, 4)}-${d.slice(4)}`
}

/**
 * A date box that always reads and types DD-MM-YYYY, whatever the computer's regional setting (the browser's own date box
 * follows Windows and can show MM/DD/YYYY). Type the digits (the dashes appear by themselves) or pick from the calendar.
 * The value given and returned is an ISO date ("YYYY-MM-DD"), or null when empty.
 */
export function DateInput({ value, onChange, label, required, error, helperText, disabled, autoFocus, size, sx }: {
  value: string | null | undefined; onChange: (iso: string | null) => void
  label?: string; required?: boolean; error?: boolean; helperText?: string; disabled?: boolean; autoFocus?: boolean
  size?: 'small' | 'medium'; sx?: SxProps<Theme>
}) {
  const [text, setText] = useState(() => toShown(value))
  const picker = useRef<HTMLInputElement>(null)
  // Follow changes made from outside (e.g. a value filled in by the form), unless the box already shows that date.
  useEffect(() => {
    const iso = value ? value.slice(0, 10) : null
    const typingUnfinished = !iso && text !== '' && toIso(text) === null
    if (toIso(text) !== iso && !typingUnfinished) setText(toShown(iso))
  }, [value]) // eslint-disable-line react-hooks/exhaustive-deps

  const incomplete = text.length > 0 && toIso(text) === null
  const type = (raw: string) => {
    const t = mask(raw)
    setText(t)
    const iso = toIso(t)
    if (iso) onChange(iso)
    else if (t === '') onChange(null)
  }
  const openCalendar = () => {
    const el = picker.current
    if (!el) return
    try { el.showPicker() } catch { el.focus(); el.click() }
  }

  return (
    <TextField label={label} required={required} disabled={disabled} autoFocus={autoFocus} size={size} sx={sx}
      value={text} placeholder="DD-MM-YYYY" onChange={(e) => type(e.target.value)}
      onBlur={() => { if (incomplete) onChange(null) }}
      error={error || incomplete}
      helperText={incomplete ? 'Enter the date as DD-MM-YYYY, e.g. 03-02-2001' : helperText}
      slotProps={{
        inputLabel: { shrink: true },
        htmlInput: { inputMode: 'numeric', maxLength: 10 },
        input: {
          endAdornment: (
            <InputAdornment position="end" sx={{ position: 'relative' }}>
              <IconButton size="small" edge="end" onClick={openCalendar} disabled={disabled} aria-label="Choose from the calendar" tabIndex={-1}>
                <CalendarDays size={17} />
              </IconButton>
              {/* the browser's calendar, used only for picking; never shown as a box */}
              <input ref={picker} type="date" tabIndex={-1} aria-hidden value={toIso(text) ?? ''}
                onChange={(e) => { setText(toShown(e.target.value)); onChange(e.target.value || null) }}
                style={{ position: 'absolute', right: 0, bottom: 0, width: 1, height: 1, opacity: 0, pointerEvents: 'none', border: 0, padding: 0 }} />
            </InputAdornment>
          ),
        },
      }} />
  )
}
