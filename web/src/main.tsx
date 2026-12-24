import { StrictMode, useMemo } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { CssBaseline } from '@mui/material'
import { ThemeProvider } from '@mui/material/styles'
// Fonts are bundled (parish PCs may be offline).
import '@fontsource-variable/plus-jakarta-sans'
import '@fontsource/cormorant-garamond/600.css'
import '@fontsource/cormorant-garamond/700.css'
import '@fontsource/cormorant-garamond/700-italic.css'   // the parish name on the dashboard
import App from './App'
import { createAppTheme } from './theme'
import { AppearanceProvider, useAppearance } from './appearance'
import './index.css'

const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false, retry: 1, staleTime: 30_000 } },
})

/** The light/dark mode to start in: the saved choice, else the system setting, worked out before the first render (no light flash first). */
const initialMode: 'light' | 'dark' = (() => {
  try {
    const m = localStorage.getItem('mui-mode')
    if (m === 'light' || m === 'dark') return m
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  } catch { return 'light' }
})()

/** Recalculates the theme when light/dark changes, so theme.palette.mode stays right (typed only with CSS-variable augmentation, hence the spread). */
const FORCE_RERENDER = { forceThemeRerender: true } as object

/** The Material theme follows the accent of the colour theme in force (light mode); dark mode keeps its own accent. */
function Themed({ children }: { children: React.ReactNode }) {
  const { effective } = useAppearance()
  const theme = useMemo(() => createAppTheme(effective.primary), [effective.primary])
  return (
    // Light/dark choice is remembered per browser; defaults to the system setting. forceThemeRerender keeps theme.palette.mode in step with the switch (the top bar, sidebar and cards read it).
    <ThemeProvider theme={theme} defaultMode={initialMode} {...FORCE_RERENDER}>
      <CssBaseline enableColorScheme />
      {children}
    </ThemeProvider>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AppearanceProvider>
        <Themed>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </Themed>
      </AppearanceProvider>
    </QueryClientProvider>
  </StrictMode>,
)
