import express from 'express'
import cors from 'cors'
import { authRouter } from './routes/auth.js'
import { socioRouter } from './routes/socio.js'
import { pagosRouter } from './routes/pagos.js'
import { panelRouter } from './routes/panel.js'
import { demoRouter } from './routes/demo.js'
import { tareasRouter } from './routes/tareas.js'

export const app = express()
// En Vercel hay un intermediario adelante: así req.ip es la de cada visitante (límite de intentos del login)
if (process.env.VERCEL) app.set('trust proxy', 1)

const origenes = (process.env.CORS_ORIGINS ?? '').split(',').map((o) => o.trim()).filter(Boolean)
app.use(cors({ origin: origenes }))
app.use(express.json({ limit: '100kb' }))
app.disable('x-powered-by')

// Las respuestas tienen datos de cada persona: que no queden guardadas en el camino
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})

app.get('/api/salud', (req, res) => res.json({ ok: true }))
app.use('/api/auth', authRouter)
app.use('/api/socio', socioRouter)
app.use('/api/panel', panelRouter)
app.use('/api/pagos', pagosRouter)
app.use('/api/demo', demoRouter)
app.use('/api/tareas', tareasRouter)

app.use((req, res) => res.status(404).json({ error: 'No encontrado.' }))

// Errores no previstos: se registran en el servidor y al cliente va un mensaje genérico
app.use((err, req, res, next) => {
  if (err.status >= 400 && err.status < 500) return res.status(err.status).json({ error: 'No entendimos el pedido.' })
  console.error(err)
  res.status(500).json({ error: 'Algo salió mal. Probá de nuevo.' })
})
