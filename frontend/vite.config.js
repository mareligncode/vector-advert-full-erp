import { fileURLToPath } from 'node:url'
import { dirname } from 'node:path'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const __dirname = dirname(fileURLToPath(import.meta.url))

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, __dirname, '')
  const proxyTarget = (env.VITE_BASE_URL || 'http://localhost:5000').replace(/\/+$/, '')
  const proxyHeaders = proxyTarget.includes('ngrok')
    ? { 'ngrok-skip-browser-warning': 'true' }
    : undefined

  return {
    plugins: [
      tailwindcss(),
      react()
    ],
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: proxyTarget,
          changeOrigin: true,
          secure: false,
          ...(proxyHeaders ? { headers: proxyHeaders } : {})
        },
        '/uploads': {
          target: proxyTarget,
          changeOrigin: true,
          secure: false,
          ...(proxyHeaders ? { headers: proxyHeaders } : {})
        }
      }
    }
  }
})
