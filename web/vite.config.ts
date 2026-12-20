import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Dev: the React dev server proxies /api to the .NET backend.
// Build: output goes into the backend's wwwroot so the app ships as one program.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:5185' } },
  build: { outDir: '../api/wwwroot', emptyOutDir: true },
})
