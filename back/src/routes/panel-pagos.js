import { Router } from 'express'
import { prisma } from '../db.js'
import { limitar } from '../limite.js'
import { anularPago, cobrarAhora, elegirPlan, ErrorDePago, sePuedeAnular } from '../pagos/cuota.js'
import { ajustarRenovacion, ajustarTodas } from '../pagos/renovacion.js'
import { diaDeBase, diaEnArgentina, momentoEnArgentina, sumarMeses } from '../reglas/fechas.js'
import { esId } from '../validar.js'

// Pagos y precios. Lo monta panel.js, que ya comprobó que es recepción.
export const panelPagosRouter = Router()

panelPagosRouter.param('id', (req, res, next, valor) => {
  req.idPedido = Number(valor)
  if (!esId(req.idPedido)) return res.status(404).json({ error: 'No encontrado.' })
  next()
})

const dia = (fecha) => fecha && diaDeBase(fecha)

export const CON_QUIEN = { cargadoPor: { select: { nombre: true } } }
export const pagoPublico = (p, socio) => ({
  id: p.id, fecha: p.creadoEn, monto: p.monto, plan: p.planNombre, tipo: p.tipo, automatico: p.automatico, medio: p.medio, estado: p.estado,
  desde: dia(p.desde), hasta: dia(p.hasta), cargadoPor: p.cargadoPor?.nombre ?? null, anulable: sePuedeAnular(p, socio),
})

// Los errores esperados se muestran; los demás siguen su camino
function responderError(error, res) {
  if (!(error instanceof ErrorDePago)) throw error
  res.status(409).json({ error: error.message })
}

// GET /api/panel/pagos?mes=2026-12: los pagos de ese mes (si no viene, el actual)
panelPagosRouter.get('/pagos', async (req, res) => {
  const actual = diaEnArgentina().slice(0, 7)
  const mes = req.query.mes ?? actual
  if (typeof mes !== 'string' || !/^20\d{2}-(0[1-9]|1[0-2])$/.test(mes)) return res.status(400).json({ error: 'El mes no es válido.' })
  const primero = `${mes}-01`
  const creadoEn = { gte: momentoEnArgentina(primero, '00:00'), lt: momentoEnArgentina(sumarMeses(primero, 1), '00:00') }
  const [pagos, porMedio] = await Promise.all([
    prisma.pago.findMany({
      where: { creadoEn, estado: { in: ['APROBADO', 'ANULADO'] } },
      orderBy: [{ creadoEn: 'desc' }, { id: 'desc' }],
      take: 200,
      include: { ...CON_QUIEN, socio: { select: { id: true, numero: true, venceEl: true, ultimoPagoId: true, usuario: { select: { nombre: true } } } } },
    }),
    prisma.pago.groupBy({ by: ['medio'], where: { creadoEn, estado: 'APROBADO' }, _sum: { monto: true }, _count: true }),
  ])
  res.json({
    mes, actual,
    totales: porMedio.map((t) => ({ medio: t.medio, monto: t._sum.monto, cantidad: t._count })),
    pagos: pagos.map((p) => ({ ...pagoPublico(p, p.socio), socio: { id: p.socio.id, numero: p.socio.numero, nombre: p.socio.usuario.nombre } })),
  })
})

const limitarCobros = limitar({ maximo: 60, minutos: 15, mensaje: 'Cargaste muchos pagos seguidos. Probá de nuevo en unos minutos.' })

panelPagosRouter.post('/pagos', limitarCobros, async (req, res) => {
  const { medio, venceEl, monto } = req.body ?? {}
  const socioId = Number(req.body?.socioId)
  // Con planId es pasar a un plan más caro: se cobra solo la diferencia
  const planId = req.body?.planId === undefined ? undefined : Number(req.body.planId)
  if (!esId(socioId)) return res.status(400).json({ error: 'Elegí un socio.' })
  if (planId !== undefined && !esId(planId)) return res.status(400).json({ error: 'Elegí un plan.' })
  if (medio !== 'EFECTIVO' && medio !== 'TRANSFERENCIA') return res.status(400).json({ error: 'Elegí cómo pagó.', campo: 'medio' })
  try {
    const pago = await cobrarAhora({ socioId, planId, medio, venceEl: String(venceEl), monto, usuarioId: req.usuario.id })
    await ajustarRenovacion(socioId)
    res.status(201).json({ pago: { id: pago.id, monto: pago.monto, hasta: dia(pago.hasta) } })
  } catch (e) {
    responderError(e, res)
  }
})

panelPagosRouter.post('/pagos/:id/anular', async (req, res) => {
  try {
    const { socioId } = await anularPago(req.idPedido)
    await ajustarRenovacion(socioId)
    res.json({ ok: true })
  } catch (e) {
    responderError(e, res)
  }
})

// Elige el plan del próximo pago, sin cobrar nada ahora
panelPagosRouter.post('/socios/:id/plan', async (req, res) => {
  const planId = Number(req.body?.planId)
  if (!esId(planId)) return res.status(400).json({ error: 'Elegí un plan.' })
  try {
    await elegirPlan(req.idPedido, planId)
    await ajustarRenovacion(req.idPedido)
    res.json({ ok: true })
  } catch (e) {
    responderError(e, res)
  }
})

// Cambia el precio de un plan. Vale para los próximos pagos: los anteriores guardan su monto.
panelPagosRouter.patch('/planes/:id', async (req, res) => {
  const { precio } = req.body ?? {}
  if (!Number.isInteger(precio) || precio < 1000 || precio > 1_000_000) {
    return res.status(400).json({ error: 'El precio tiene que ser un número entero entre $1.000 y $1.000.000.', campo: 'precio' })
  }
  const { count } = await prisma.plan.updateMany({ where: { id: req.idPedido }, data: { precio } })
  if (!count) return res.status(404).json({ error: 'No encontramos ese plan.' })
  await ajustarTodas()
  res.json({ ok: true })
})
