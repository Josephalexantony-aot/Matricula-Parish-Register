import { alpha, createTheme } from '@mui/material/styles'

/**
 * Glassmorphic theme with light and dark colour schemes.
 * Every MUI surface (cards, tables, dialogs, menus, inputs) becomes frosted glass, so all screens —
 * including the generic module screens — share the look without per-page styling.
 */

export const SERIF = '"Cormorant Garamond", Georgia, "Nirmala UI", serif'
export const SANS = '"Plus Jakarta Sans Variable", "Plus Jakarta Sans", "Segoe UI", "Nirmala UI", "Noto Sans Malayalam", Arial, sans-serif'

/** Accent gradients used by icon badges, progress bars and pills. */
export const ACCENTS = {
  gold: ['#f6c56b', '#d9962b'],
  blue: ['#6aa8ff', '#3b6ef5'],
  teal: ['#4fd6b4', '#14a38b'],
  coral: ['#ff8f8f', '#e85a7a'],
  purple: ['#b79bff', '#7c5cf2'],
} as const
export type Accent = keyof typeof ACCENTS
export const gradient = (a: Accent, angle = 135) => `linear-gradient(${angle}deg, ${ACCENTS[a][0]}, ${ACCENTS[a][1]})`

const glass = {
  light: { bg: 'rgba(255,255,255,0.80)', bgStrong: 'rgba(255,255,255,0.93)', border: 'rgba(255,255,255,0.6)', shadow: '0 8px 32px rgba(60, 50, 110, 0.10), 0 1.5px 4px rgba(60, 50, 110, 0.06)', highlight: 'inset 0 1px 0 rgba(255,255,255,0.7)' },
  dark: { bg: 'rgba(22, 28, 48, 0.74)', bgStrong: 'rgba(22, 28, 48, 0.93)', border: 'rgba(255,255,255,0.12)', shadow: '0 10px 36px rgba(0, 0, 0, 0.45), 0 2px 6px rgba(0,0,0,0.3)', highlight: 'inset 0 1px 0 rgba(255,255,255,0.06)' },
}

/** Glass surface styles for the current mode (use inside sx callbacks: sx={(t) => glassSx(t)}). */
export function glassSx(mode: 'light' | 'dark', strong = false) {
  const g = glass[mode]
  return {
    background: strong ? g.bgStrong : g.bg,
    backdropFilter: 'blur(24px) saturate(160%)',
    WebkitBackdropFilter: 'blur(24px) saturate(160%)',
    border: `1px solid ${g.border}`,
    boxShadow: `${g.shadow}, ${g.highlight}`,
  }
}

/** The glass theme. `primary` is the light-mode accent (buttons, links); dark mode keeps its own accent. */
export function createAppTheme(primary = '#4f46e5') {
  return createTheme({
  // Without this MUI defaults to 'media': its CSS variables then follow the OS setting and ignore the light/dark toggle,
  // so the two fought each other (flickering). 'class' makes the toggle the single source of truth (class on <html>).
  cssVariables: { colorSchemeSelector: 'class' },
  colorSchemes: {
    light: {
      palette: {
        primary: { main: primary, contrastText: '#fff' },
        secondary: { main: '#c98a1e' },
        success: { main: '#0f9f6e' },
        background: { default: '#f7f3ec', paper: glass.light.bgStrong },
        text: { primary: '#000000', secondary: '#5d5a72' },
        divider: 'rgba(40, 35, 80, 0.10)',
      },
    },
    dark: {
      palette: {
        primary: { main: '#8ea2ff', contrastText: '#0b1020' },
        secondary: { main: '#f0b955' },
        success: { main: '#43d6a5' },
        background: { default: '#0b1020', paper: glass.dark.bgStrong },
        text: { primary: '#eef0fa', secondary: '#a7aec8' },
        divider: 'rgba(255, 255, 255, 0.10)',
      },
    },
  },
  shape: { borderRadius: 14 },
  typography: {
    fontFamily: SANS,
    h4: { fontWeight: 700, letterSpacing: '-0.02em' },
    h5: { fontWeight: 700, letterSpacing: '-0.015em' },
    h6: { fontWeight: 650, letterSpacing: '-0.01em' },
    button: { textTransform: 'none', fontWeight: 600 },
    overline: { fontWeight: 700, letterSpacing: '0.08em' },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: { body: { backgroundColor: 'transparent' } },
    },
    MuiPaper: {
      styleOverrides: {
        root: ({ theme: t }) => ({
          backgroundImage: 'none',
          ...glassSx('light', true),
          ...t.applyStyles('dark', glassSx('dark', true)),
        }),
      },
    },
    MuiCard: {
      defaultProps: { variant: 'outlined' },
      styleOverrides: {
        root: ({ theme: t }) => ({
          borderRadius: 18,
          ...glassSx('light'),
          ...t.applyStyles('dark', glassSx('dark')),
          transition: 'box-shadow .2s ease, transform .2s ease, background .2s ease',
        }),
      },
    },
    MuiDialog: { styleOverrides: { paper: { borderRadius: 20 } } },
    MuiMenu: { styleOverrides: { paper: { borderRadius: 14 } } },
    MuiPopover: { styleOverrides: { paper: { borderRadius: 14 } } },
    MuiAppBar: { styleOverrides: { root: { background: 'transparent', boxShadow: 'none', border: 0, backdropFilter: 'none' } } },
    MuiDrawer: { styleOverrides: { paper: { background: 'transparent', border: 0, boxShadow: 'none', backdropFilter: 'none' } } },
    MuiTableCell: {
      styleOverrides: {
        root: ({ theme: t }) => ({ borderColor: t.palette.divider }),
        head: ({ theme: t }) => ({ fontWeight: 700, color: t.palette.text.secondary, fontSize: 12.5, letterSpacing: '0.02em', textTransform: 'uppercase' }),
      },
    },
    MuiTableRow: {
      styleOverrides: {
        root: ({ theme: t }) => ({
          '&.MuiTableRow-hover:hover': { backgroundColor: alpha('#ffffff', 0.7), ...t.applyStyles('dark', { backgroundColor: alpha('#ffffff', 0.05) }) },
          // Rows that open something (class "row-link", used by every clickable table): a clear highlight in the theme's
          // accent colour with a bar on the left, so it reads as "click to open". Rows that only show data stay plain.
          '&.row-link': { cursor: 'pointer', transition: 'background-color .12s ease, box-shadow .12s ease' },
          '&.row-link:hover': {
            backgroundColor: 'rgba(var(--accent-rgb), 0.12)', boxShadow: 'inset 4px 0 0 rgb(var(--accent-rgb))',
            ...t.applyStyles('dark', { backgroundColor: 'rgba(142, 162, 255, 0.12)', boxShadow: 'inset 4px 0 0 #8ea2ff' }),
          },
        }),
      },
    },
    MuiTablePagination: { styleOverrides: { root: { borderTop: 0 } } },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: 12, transition: 'all .18s ease', whiteSpace: 'nowrap', flexShrink: 0 },
        contained: {
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.25), 0 4px 14px rgba(var(--accent-rgb), 0.25)',
          '&:hover': { transform: 'translateY(-1px)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.25), 0 8px 20px rgba(var(--accent-rgb), 0.32)' },
        },
        outlined: ({ theme: t }) => ({
          background: 'rgba(255,255,255,0.35)', borderColor: 'rgba(255,255,255,0.7)',
          ...t.applyStyles('dark', { background: 'rgba(255,255,255,0.04)', borderColor: 'rgba(255,255,255,0.16)' }),
        }),
      },
    },
    MuiTextField: { defaultProps: { size: 'small', fullWidth: true } },
    MuiOutlinedInput: {
      styleOverrides: {
        root: ({ theme: t }) => ({
          borderRadius: 12,
          background: 'rgba(255,255,255,0.55)',
          '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(60,50,110,0.14)' },
          ...t.applyStyles('dark', { background: 'rgba(255,255,255,0.04)', '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,0.14)' } }),
        }),
      },
    },
    MuiChip: { styleOverrides: { root: { borderRadius: 999, fontWeight: 600 } } },
    MuiAlert: {
      styleOverrides: { root: { borderRadius: 14, backdropFilter: 'blur(12px)', border: '1px solid rgba(255,255,255,0.35)' } },
    },
    MuiListItemButton: {
      styleOverrides: { root: { borderRadius: 12, transition: 'background .15s ease, box-shadow .15s ease' } },
    },
    MuiTooltip: { styleOverrides: { tooltip: { borderRadius: 8, fontSize: 12 } } },
  },
})
}

export const theme = createAppTheme()
