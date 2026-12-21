import { Router } from 'express'
import { MODO_DEMO, REGLAS } from '../config.js'
import { prisma } from '../db.js'
import { limitar } from '../limite.js'
import { clasePublica, clasesAlDia, CON_RESERVAS, ofertasDe } from '../clases/agenda.js'
import { enviarPendientes } from '../avisos/avisos.js'
import { ponerAlDia } from '../avisos/tareas.js'
import { cancelarReserva, ErrorDeClase, motivo, reservar, simularEspera } from '../clases/reservas.js'
import { diaEnArgentina, momentoEnArgentina, sumarDias } from '../reglas/fechas.js'
import { esId } from '../validar.js'

// Se monta dentro de /api/socio: acá req.socio ya es el que inició sesión
export const socioClasesRouter = Router()

// GET /api/socio/clases: la agenda de la semana, con mis reservas
socioClasesRouter.get('/', async (req, res) => {
  const { socio } = req
  await clasesAlDia()
  await ponerAlDia()
  const ahora = new Date()
  const hoy = diaEnArgentina(ahora)
  const dias = Array.from({ length: REGLAS.diasAgenda }, (_, n) => sumarDias(hoy, n))
  const [clases, ofertas] = await Promise.all([
    prisma.clase.findMany({ where: { inicio: { gt: ahora, lt: momentoEnArgentina(sumarDias(hoy, REGLAS.diasAgenda), '00:00') } }, orderBy: [{ inicio: 'asc' }, { id: 'asc' }], include: CON_RESERVAS }),
    ofertasDe(socio.id, ahora),
  ])
  res.json({
    hoy, dias, ofertas,
    // Por qué no puede reservar (PLAN o DEBE), o null
    motivo: motivo(socio, hoy, ahora),
    clases: clases.map((c) => ({ ...clasePublica(c, socio.id), motivo: motivo(socio, diaEnArgentina(c.inicio), ahora) })),
    esDemo: MODO_DEMO,
  })
})

const limitarReservas = limitar({ maximo: 80, minutos: 15, mensaje: 'Hiciste muchos cambios seguidos. Esperá unos minutos.' })
socioClasesRouter.param('id', (req, res, next, valor) => {
  req.claseId = Number(valor)
  if (!esId(req.claseId)) return res.status(404).json({ error: 'No encontramos esa clase.' })
  next()
})

const responder = (accion) => async (req, res) => {
  try {
    const resultado = await accion(req)
    await enviarPendientes()
    res.json({ ok: true, ...resultado })
  } catch (e) {
    if (!(e instanceof ErrorDeClase)) throw e
    res.status(409).json({ error: e.message })
  }
}

// Reserva o confirma el lugar ofrecido. Con { espera: true } se anota en la lista.
socioClasesRouter.post('/:id/reserva', limitarReservas, responder((req) => reservar({ claseId: req.claseId, socioId: req.socio.id, espera: req.body?.espera === true })))
socioClasesRouter.delete('/:id/reserva', limitarReservas, responder((req) => cancelarReserva({ claseId: req.claseId, socioId: req.socio.id })))

// Solo en la demo: hace avanzar la lista de espera sin tener que esperar
socioClasesRouter.post('/:id/simular-espera', limitarReservas, (req, res, next) => {
  if (!MODO_DEMO) return res.status(404).json({ error: 'No encontrado.' })
  next()
}, responder((req) => simularEspera({ claseId: req.claseId, socioId: req.socio.id })))
