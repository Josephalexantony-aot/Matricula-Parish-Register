import type { ReactNode } from 'react'
import { Alert, Box, Chip, CircularProgress, InputAdornment, Stack, TextField, Typography } from '@mui/material'
import SearchIcon from '@mui/icons-material/Search'
import { statusLabel } from '../format'
import { SERIF } from '../theme'

export function PageHeader({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    // The buttons keep their natural size: when there is not enough room they move to a second line instead of squeezing.
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} useFlexGap sx={{ mb: 3, alignItems: { sm: 'flex-end' }, justifyContent: 'space-between', flexWrap: { sm: 'wrap' } }}>
      <Box sx={{ flex: { sm: '1 1 260px' }, minWidth: 0 }}>
        <Typography component="h1" sx={{ fontFamily: SERIF, fontSize: { xs: 34, md: 44 }, fontWeight: 700, lineHeight: 1.05, letterSpacing: '-0.01em' }}>{title}</Typography>
        {subtitle && <Typography color="text.secondary" sx={{ mt: 0.75 }}>{subtitle}</Typography>}
      </Box>
      {actions && <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', justifyContent: 'flex-end', ml: { sm: 'auto' } }}>{actions}</Stack>}
    </Stack>
  )
}

/** Read-only label/value pair; hides itself when empty unless `always` is set. */
export function Field({ label, value, always }: { label: string; value: ReactNode; always?: boolean }) {
  if (!always && (value === null || value === undefined || value === '')) return null
  return (
    <Box>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', lineHeight: 1.4 }}>{label}</Typography>
      <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{value === '' || value == null ? '—' : value}</Typography>
    </Box>
  )
}

export function FieldGrid({ children }: { children: ReactNode }) {
  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' } }}>
      {children}
    </Box>
  )
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <TextField
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      autoFocus
      slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> } }}
      sx={{ maxWidth: 480 }}
    />
  )
}

export function Loading() {
  return <Box sx={{ display: 'flex', justifyContent: 'center', p: 6 }}><CircularProgress /></Box>
}

export function ErrorBox({ error }: { error: unknown }) {
  return <Alert severity="error">{error instanceof Error ? error.message : 'Something went wrong.'}</Alert>
}

export function StatusChip({ status }: { status: string }) {
  if (status === 'Active') return null
  const color = status === 'Deceased' ? 'default' : 'warning'
  return <Chip size="small" color={color} variant="outlined" label={statusLabel[status] ?? status} />
}
