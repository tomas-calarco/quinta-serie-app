import { Router } from 'express'
import { MODO_DEMO } from '../config.js'
import { exigirCron } from '../cron.js'
import { reiniciarDemo } from '../demo/reiniciar.js'

export const demoRouter = Router()

// GET /api/demo/reiniciar: una vez por noche. Borra todo, así que fuera de la demo no existe: en un gimnasio real se perderían los socios.
demoRouter.get('/reiniciar', exigirCron, async (req, res) => {
  if (!MODO_DEMO) return res.status(404).json({ error: 'No encontrado.' })
  res.json({ ok: true, ...(await reiniciarDemo()) })
})
