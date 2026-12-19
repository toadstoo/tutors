import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import waitOn from 'wait-on'

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'wait-for-api',
      async configureServer() {
        await waitOn({
          resources: ['http://localhost:3001/api/health'],
          timeout: 30000,
          interval: 500,
          validateStatus: (status) => status >= 200 && status < 300,
        })
      },
    },
  ],
  server: {
    host: true,
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
})