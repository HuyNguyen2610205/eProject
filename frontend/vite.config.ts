import path from 'path'
import { request } from 'node:http'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

// Only the local Vite process holds the passwords. Identity still verifies every sign-in.
function localDemoLogin(): Plugin {
  return {
    name: 'local-demo-login',
    apply: 'serve',
    configureServer(server) {
      if (process.env.VITE_LOCAL_DEMO !== 'true') return
      const isolated = process.env.E2E_GATEWAY_URL === 'http://localhost:15169'
      const host = isolated ? 'localhost:15173' : 'localhost:5173'
      server.middlewares.use('/api/auth/login/demo', (req, res) => {
        const role = /^\/(user|philanthropist|admin)$/.exec(req.url ?? '')?.[1]
        const password = role && process.env[`LOCAL_DEMO_${role.toUpperCase()}`]
        if (!password || req.method !== 'POST' || req.headers.host !== host ||
            req.headers.origin !== `http://${host}` || req.headers.forwarded ||
            Object.keys(req.headers).some(key => key.startsWith('x-forwarded-')) ||
            !['::1', '127.0.0.1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '')) {
          res.writeHead(403).end()
          return
        }
        const body = JSON.stringify({ email: `demo.${role}@example.com`, password, rememberMe: false })
        const login = request({
          hostname: 'localhost', port: isolated ? 15169 : 5169, path: '/api/auth/login', method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body), Origin: req.headers.origin },
        }, response => {
          res.writeHead(response.statusCode ?? 502, { ...response.headers, 'cache-control': 'no-store' })
          response.pipe(res)
        })
        login.setTimeout(15000, () => login.destroy())
        login.on('error', () => { if (!res.headersSent) res.writeHead(502).end() })
        login.end(body)
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), localDemoLogin()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  server: {
    port: 5173,
    watch: {
      ignored: ['**/playwright-report/**', '**/test-results/**'],
    },
    proxy: {
      '/api': {
        target: process.env.E2E_GATEWAY_URL || 'http://localhost:5169',
        changeOrigin: true,
        secure: false,
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('node_modules')) {
            if (
              id.includes('/react/') ||
              id.includes('\\react\\') ||
              id.includes('/react-dom/') ||
              id.includes('\\react-dom\\') ||
              id.includes('react-router')
            ) {
              return 'react-vendor'
            }
            return 'vendor'
          }
        },
      },
    },
  },
})
