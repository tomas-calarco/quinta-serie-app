import { Router } from 'express'
import { prisma } from '../db.js'
import { limitar } from '../limite.js'
import { cancelarClase, clasesAlDia, CON_ACTIVIDAD, CON_RESERVAS, crearHorarios, editarClase } from '../clases/agenda.js'
import { enviarPendientes } from '../avisos/avisos.js'
import { ponerAlDia } from '../avisos/tareas.js'
import { ErrorDeClase, motivo } from '../clases/reservas.js'
import { estadoCuota } from '../reglas/cuota.js'
import { diaDeBase, diaEnArgentina, momentoEnArgentina, sumarDias } from '../reglas/fechas.js'
import { esId, leerClase, leerHorario } from '../validar.js'

// Se monta dentro de /api/panel: solo recepción.
export const panelClasesRouter = Router()

panelClasesRouter.param('id', (req, res, next, valor) => {
  req.idPedido = Number(valor)
  if (!esId(req.idPedido)) return res.status(404).json({ error: 'No encontrado.' })
  next()
})

const publica = (c) => {
  const cuantos = (estado) => c.reservas.filter((r) => r.estado === estado).length
  return {
    id: c.id, dia: diaEnArgentina(c.inicio), inicio: c.inicio, actividad: c.actividad.nombre, profe: c.profe, cupo: c.cupo,
    cancelada: c.estado === 'CANCELADA', semanal: c.horarioId !== null, empezo: c.inicio <= new Date(),
    confirmados: cuantos('CONFIRMADA'), ofrecidos: cuantos('OFRECIDA'), enEspera: cuantos('EN_ESPERA'),
  }
}

// GET /api/panel/clases?semana=0: 0 es desde hoy, 1 los siete días siguientes
panelClasesRouter.get('/clases', async (req, res) => {
  await clasesAlDia()
  await ponerAlDia()
  const hoy = diaEnArgentina()
  const semana = req.query.semana === '1' ? 1 : 0
  const dias = Array.from({ length: 7 }, (_, n) => sumarDias(hoy, semana * 7 + n))
  const [clases, actividades] = await Promise.all([
    prisma.clase.findMany({ where: { inicio: { gte: momentoEnArgentina(dias[0], '00:00'), lt: momentoEnArgentina(sumarDias(dias[6], 1), '00:00') } }, orderBy: [{ inicio: 'asc' }, { id: 'asc' }], include: CON_RESERVAS }),
    prisma.actividad.findMany({ orderBy: { nombre: 'asc' }, select: { nombre: true } }),
  ])
  res.json({ hoy, dias, clases: clases.map(publica), actividades: actividades.map((a) => a.nombre) })
})

panelClasesRouter.get('/clases/:id', async (req, res) => {
  await ponerAlDia()
  const clase = await prisma.clase.findUnique({
    where: { id: req.idPedido },
    include: { ...CON_ACTIVIDAD, reservas: { ...CON_RESERVAS.reservas, include: { socio: { include: { plan: true, planSiguiente: true, usuario: { select: { nombre: true } } } } } } },
  })
  if (!clase) return res.status(404).json({ error: 'No encontramos esa clase.' })
  const dia = diaEnArgentina(clase.inicio)
  res.json({
    clase: publica(clase),
    anotados: clase.reservas.map(({ id, estado, ofertaVenceEl, socio }) => ({
      id, estado, ofertaVenceEl, socioId: socio.id, nombre: socio.usuario.nombre, numero: socio.numero, cuota: estadoCuota(diaDeBase(socio.venceEl)).estado,
      // Se anotó y después cambió a un plan sin clases
      sinClases: ['PLAN', 'PLAN_SIGUIENTE'].includes(motivo(socio, dia)),
    })),
  })
})

const limitarCambios = limitar({ maximo: 60, minutos: 15, mensaje: 'Hiciste muchos cambios seguidos. Esperá unos minutos.' })
const responder = (accion, estado = 200) => async (req, res) => {
  try {
    await accion(req)
    await enviarPendientes()
    res.status(estado).json({ ok: true })
  } catch (e) {
    if (!(e instanceof ErrorDeClase)) throw e
    res.status(409).json({ error: e.message })
  }
}
const leer = (leerDatos) => (req, res, next) => {
  const { datos, error, campo } = leerDatos(req.body)
  if (error) return res.status(400).json({ error, campo })
  req.datos = datos
  next()
}

panelClasesRouter.post('/horarios', limitarCambios, leer(leerHorario), responder((req) => crearHorarios(req.datos), 201))
// "siguientes": también las que vienen del mismo horario
panelClasesRouter.patch('/clases/:id', limitarCambios, leer(leerClase), responder((req) => editarClase({ claseId: req.idPedido, siguientes: req.body.siguientes === true, ...req.datos })))
panelClasesRouter.post('/clases/:id/cancelar', limitarCambios, responder((req) => cancelarClase({ claseId: req.idPedido, siguientes: req.body?.siguientes === true })))
