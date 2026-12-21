import { Router } from 'express'
import { hacerTareas } from '../avisos/tareas.js'
import { exigirCron } from '../cron.js'

export const tareasRouter = Router()

// GET /api/tareas: lista de espera, avisos de cuota y recordatorios. Se puede llamar las veces que haga falta.
tareasRouter.get('/', exigirCron, async (req, res) => {
  await hacerTareas()
  res.json({ ok: true })
})
