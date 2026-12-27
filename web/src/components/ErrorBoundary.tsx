import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Alert, AlertTitle, Box, Button, Stack } from '@mui/material'

/**
 * A safety net: if a page or a certificate fails to draw (e.g. an old record with unexpected data), this shows a short
 * message with "Try again" instead of a blank screen. Used around the whole app, around each page (reset on navigation
 * via `key`), and around the certificate in the Issue window and on the print page.
 */
export class ErrorBoundary extends Component<{ children: ReactNode; what?: string; compact?: boolean }, { error: Error | null }> {
  state: { error: Error | null } = { error: null }

  static getDerivedStateFromError(error: Error) { return { error } }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // kept in the browser console for whoever looks into it
    console.error('CDMS: a part of the page could not be shown', error, info.componentStack)
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    const what = this.props.what ?? 'This page'
    return (
      <Box sx={{ p: this.props.compact ? 2 : 3, maxWidth: 720, mx: 'auto', bgcolor: this.props.compact ? '#fff' : undefined }}>
        <Alert severity="error" variant="outlined">
          <AlertTitle>{what} could not be shown</AlertTitle>
          Something in the record being shown was not as expected. Nothing has been saved or changed.
          Try again; if it keeps happening, note which record you opened and tell the person who looks after CDMS.
          <Box component="pre" sx={{ mt: 1, mb: 0, fontSize: 12, whiteSpace: 'pre-wrap', opacity: 0.75 }}>{error.message}</Box>
          <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
            <Button size="small" variant="contained" onClick={() => this.setState({ error: null })}>Try again</Button>
            {!this.props.compact && <Button size="small" onClick={() => { window.location.href = '/' }}>Go to Home</Button>}
          </Stack>
        </Alert>
      </Box>
    )
  }
}
