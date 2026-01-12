import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0', // Allow access from network (required for mobile)
    port: 5173,
    strictPort: false,
    hmr: {
      host: 'localhost', // HMR host for development
    },
  },
})
