import { StrictMode, useMemo } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { CssBaseline, ThemeProvider } from '@mui/material'
// Fonts are bundled (parish PCs may be offline).
import '@fontsource-variable/plus-jakarta-sans'
import '@fontsource/cormorant-garamond/600.css'
import '@fontsource/cormorant-garamond/700.css'
// Fonts for the seasonal wishes (script, handwritten and classic English; matching Malayalam faces).
import '@fontsource/great-vibes/400.css'
import '@fontsource/dancing-script/600.css'
import '@fontsource/playfair-display/600-italic.css'
import '@fontsource/chilanka/400.css'
import '@fontsource/manjari/400.css'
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

/** The Material theme follows the accent of the colour theme or church season in force (light mode); dark mode keeps its own accent. */
function Themed({ children }: { children: React.ReactNode }) {
  const { effective } = useAppearance()
  const theme = useMemo(() => createAppTheme(effective.primary), [effective.primary])
  return (
    // Light/dark choice is remembered per browser; defaults to the system setting.
    <ThemeProvider theme={theme} defaultMode={initialMode}>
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
