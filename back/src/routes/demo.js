import { Router } from 'express'
import { exigirCron } from '../cron.js'
import { reiniciarDemo } from '../demo/reiniciar.js'

export const demoRouter = Router()

// GET /api/demo/reiniciar: una vez por noche
demoRouter.get('/reiniciar', exigirCron, async (req, res) => {
  res.json({ ok: true, ...(await reiniciarDemo()) })
})
