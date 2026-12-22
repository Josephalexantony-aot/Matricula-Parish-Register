import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Box, Button, Card, CardContent, Stack, TextField, Typography } from '@mui/material'
import { ApiError, api } from './api'
import { SERIF } from './theme'
import { Loading } from './components/common'
import { CdmsIdentity } from './components/Identity'

export interface User { id: string; userName: string; displayName: string; role: 'Admin' | 'Clerk' | 'Viewer' }

interface AuthState { setupRequired: boolean; user: User | null }

interface AuthContextValue {
  user: User
  isAdmin: boolean
  canEdit: boolean
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth() {
  const v = useContext(AuthContext)
  if (!v) throw new Error('useAuth outside AuthGate')
  return v
}

/** Shows first-run setup, the login screen, or the app — depending on the server's auth state. */
export function AuthGate({ children }: { children: ReactNode }) {
  const qc = useQueryClient()
  const state = useQuery({ queryKey: ['auth'], queryFn: () => api.get<AuthState>('/auth/state'), staleTime: Infinity })

  useEffect(() => {
    const expired = () => qc.invalidateQueries({ queryKey: ['auth'] })
    window.addEventListener('auth-expired', expired)
    return () => window.removeEventListener('auth-expired', expired)
  }, [qc])

  if (state.isLoading) return <Loading />
  if (state.error || !state.data) return <Box sx={{ p: 4 }}><Alert severity="error">Cannot reach the CDMS server. Is the CDMS service running?</Alert></Box>

  // Set the signed-in state directly from the server's answer (re-fetching after qc.clear() left the old screen
  // showing), and drop every other cached query so nothing from a previous user is shown.
  const switchUser = (user: User | null) => {
    qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'auth' })
    qc.setQueryData<AuthState>(['auth'], { setupRequired: false, user })
  }
  const done = (user: User) => switchUser(user)
  if (state.data.setupRequired) return <SetupScreen onDone={done} />
  if (!state.data.user) return <LoginScreen onDone={done} />

  const user = state.data.user
  const value: AuthContextValue = {
    user,
    isAdmin: user.role === 'Admin',
    canEdit: user.role === 'Admin' || user.role === 'Clerk',
    logout: async () => { await api.post('/auth/logout', {}); switchUser(null) },
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

function Shell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2 }}>
      <Card sx={{ width: '100%', maxWidth: 430, borderRadius: '26px' }}>
        <CardContent sx={{ p: 4.5 }}>
          <Box sx={{ mb: 3 }}><CdmsIdentity size="login" /></Box>
          <Typography sx={{ fontFamily: SERIF, fontWeight: 700, fontSize: 26, lineHeight: 1.1 }}>{title}</Typography>
          <Typography color="text.secondary" sx={{ mb: 3, mt: 0.5 }}>{subtitle}</Typography>
          {children}
        </CardContent>
      </Card>
    </Box>
  )
}

function LoginScreen({ onDone }: { onDone: (user: User) => void }) {
  const [userName, setUserName] = useState('')
  const [password, setPassword] = useState('')
  const login = useMutation({ mutationFn: () => api.post<User>('/auth/login', { userName, password }), onSuccess: onDone })
  return (
    <Shell title="Sign in" subtitle="Enter your user name and password to continue">
      <Stack component="form" spacing={2} onSubmit={(e) => { e.preventDefault(); login.mutate() }}>
        {login.error && <Alert severity="error">{login.error.message}</Alert>}
        <TextField label="User name" value={userName} onChange={(e) => setUserName(e.target.value)} autoFocus autoComplete="username" />
        <TextField label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        <Button type="submit" variant="contained" size="large" disabled={login.isPending || !userName || !password}>Sign in</Button>
      </Stack>
    </Shell>
  )
}

function SetupScreen({ onDone }: { onDone: (user: User) => void }) {
  const [form, setForm] = useState({ userName: '', displayName: '', password: '', confirm: '' })
  const setup = useMutation({ mutationFn: () => api.post<User>('/auth/setup', form), onSuccess: onDone })
  const errs = setup.error instanceof ApiError ? setup.error.fieldErrors : {}
  const mismatch = form.confirm.length > 0 && form.confirm !== form.password
  const bind = (k: keyof typeof form) => ({ value: form[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value })) })
  return (
    <Shell title="Welcome to CDMS" subtitle="First-time setup: create the Vicar's account — it has full access and can add the parish secretary and others later.">
      <Stack component="form" spacing={2} onSubmit={(e) => { e.preventDefault(); if (!mismatch) setup.mutate() }}>
        {setup.error && !Object.keys(errs).length && <Alert severity="error">{setup.error.message}</Alert>}
        <TextField label="Your name" {...bind('displayName')} autoFocus helperText="e.g. Fr. Joseph (Vicar)" />
        <TextField label="User name" {...bind('userName')} error={!!errs.userName} helperText={errs.userName?.[0] ?? 'Used to sign in'} />
        <TextField label="Password" type="password" {...bind('password')} error={!!errs.password} helperText={errs.password?.[0] ?? 'At least 8 characters'} />
        <TextField label="Repeat password" type="password" {...bind('confirm')} error={mismatch} helperText={mismatch ? 'Passwords do not match' : ' '} />
        <Button type="submit" variant="contained" size="large" disabled={setup.isPending || !form.userName || !form.password || mismatch}>Create Vicar's account</Button>
      </Stack>
    </Shell>
  )
}
