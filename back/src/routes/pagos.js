import { Router } from 'express'
import { prisma } from '../db.js'
import { registrarOrden } from '../pagos/cuota.js'
import { ajustarRenovacion, revisarCobro, revisarSuscripcion } from '../pagos/renovacion.js'
import { buscarOrden, firmaValida, mpActivo } from '../pagos/mercadopago.js'

export const pagosRouter = Router()

// POST /api/pagos/mercadopago: el aviso (webhook) que manda Mercado Pago cuando cambia una orden o una suscripción.
// Solo llega cuando el servidor está publicado (en tu compu, localhost no es público).
// No le creemos al aviso: con el id de la orden le preguntamos a Mercado Pago cómo está.
pagosRouter.post('/mercadopago', async (req, res) => {
  const tipo = req.body?.type ?? req.query.type
  const idDato = String(req.query['data.id'] ?? req.body?.data?.id ?? '')
  if (!['order', 'subscription_preapproval', 'subscription_authorized_payment'].includes(tipo) || !/^[A-Za-z0-9]{1,64}$/.test(idDato)) return res.json({ ok: true })
  if (!mpActivo()) return res.status(503).json({ error: 'Mercado Pago no está configurado.' })
  if (!firmaValida(req, idDato)) return res.status(401).json({ error: 'Firma inválida.' })
  try {
    if (tipo === 'subscription_authorized_payment') {
      await revisarCobro(idDato)
      return res.json({ ok: true })
    }
    if (tipo === 'subscription_preapproval') {
      const suscripcion = await prisma.suscripcion.findUnique({ where: { mpId: idDato } })
      if (suscripcion && suscripcion.estado !== 'CANCELADA') await revisarSuscripcion(suscripcion)
      return res.json({ ok: true })
    }
    // Si la orden no es nuestra (la cuenta de prueba es compartida), no se consulta nada
    const pago = await prisma.pago.findUnique({ where: { mpOrdenId: idDato }, select: { estado: true, socioId: true } })
    if (pago && pago.estado !== 'APROBADO') {
      await registrarOrden(await buscarOrden(idDato))
      await ajustarRenovacion(pago.socioId)
    }
    res.json({ ok: true })
  } catch (error) {
    // Con error, Mercado Pago vuelve a avisar más tarde
    console.error(`Aviso de Mercado Pago (${tipo} ${idDato}): ${error.message}`)
    res.status(500).json({ error: 'No se pudo procesar el aviso.' })
  }
})
