import { createHash, timingSafeEqual } from 'node:crypto'

const resumen = (texto) => createHash('sha256').update(texto).digest()

// Las tareas programadas las llama Vercel (ver "crons" en vercel.json), con la clave CRON_SECRET en el encabezado.
// Sin clave configurada, no se hace nada.
export function exigirCron(req, res, next) {
  const secreto = process.env.CRON_SECRET
  const recibido = String(req.get('authorization') ?? '')
  if (!secreto || secreto.length < 16 || !timingSafeEqual(resumen(recibido), resumen(`Bearer ${secreto}`))) {
    return res.status(401).json({ error: 'No autorizado.' })
  }
  next()
}
