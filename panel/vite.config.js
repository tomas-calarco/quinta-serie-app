import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// Le agrega a la página publicada qué puede cargar y con qué servidor puede hablar.
// Si alguien lograra meter código en el panel, el navegador no lo deja correr ni mandar datos a otro lado.
function proteger(apiUrl) {
  if (process.env.VERCEL && !apiUrl) throw new Error('Falta VITE_API_URL en las variables de Vercel.')
  const api = new URL(apiUrl || 'http://localhost:3011').origin
  const politica = [
    "default-src 'none'",
    "script-src 'self'",
    // El lector de QR trabaja en un proceso aparte
    "worker-src 'self' blob:",
    "style-src 'self' https://fonts.googleapis.com",
    'font-src https://fonts.gstatic.com',
    "img-src 'self' data:",
    `connect-src ${api}`,
    "media-src 'self' blob:",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ')
  return {
    name: 'proteger',
    apply: 'build',
    transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: politica }, injectTo: 'head-prepend' }],
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), proteger(loadEnv(mode, process.cwd()).VITE_API_URL)],
  server: { port: 5183, strictPort: true },
}))
