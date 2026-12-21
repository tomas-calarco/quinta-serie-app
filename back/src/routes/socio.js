import { Router } from 'express'
import { prisma } from '../db.js'
import { requerirAuth, SECRETO } from '../auth.js'
import { MODO_DEMO } from '../config.js'
import { registrarIngreso } from '../ingresos.js'
import { limitar } from '../limite.js'
import { cobrarAhora, elegirPlan, ErrorDePago, linkDePago, revisarPendientes, simularRenovacion } from '../pagos/cuota.js'
import { ErrorMercadoPago, mpActivo } from '../pagos/mercadopago.js'
import { aplicarPlanes, CON_PLANES, opcionesDePlan, proximoPago, renovacionPublica, siguientePublico } from '../pagos/planes.js'
import { ajustarRenovacion, apagarRenovacion, prenderRenovacion, renovacionDisponible, revisarRenovacion } from '../pagos/renovacion.js'
import { ofertasDe } from '../clases/agenda.js'
import { ponerAlDia } from '../avisos/tareas.js'
import { estadoCuota } from '../reglas/cuota.js'
import { codigosQr } from '../reglas/qr.js'
import { diaDeBase, diaEnArgentina, inicioDelMes } from '../reglas/fechas.js'
import { esId } from '../validar.js'
import { socioAvisosRouter } from './socio-avisos.js'
import { socioClasesRouter } from './socio-clases.js'

export const socioRouter = Router()

// Todo lo de acá es del socio que inició sesión: su id sale del token, nunca de lo que manda el navegador
socioRouter.use(requerirAuth('SOCIO'), aplicarPlanes, async (req, res, next) => {
  const buscar = () => prisma.socio.findUnique({
    where: { usuarioId: req.usuario.id },
    include: { ...CON_PLANES, usuario: { select: { nombre: true } } },
  })
  let socio = await buscar()
  if (!socio) return res.status(401).json({ error: 'Tu sesión venció. Volvé a entrar.' })
  // Venció con la renovación prendida: puede estar cobrada y todavía sin anotar
  if (socio.suscripciones[0]?.mpId && estadoCuota(diaDeBase(socio.venceEl)).diasRestantes <= 0) {
    await revisarRenovacion(socio.id)
    socio = await buscar()
  }
  req.socio = socio
  next()
})

socioRouter.use('/clases', socioClasesRouter)
socioRouter.use('/avisos', socioAvisosRouter)

const entrenamientosDelMes = (socioId, ahora) =>
  prisma.ingreso.count({ where: { socioId, permitido: true, fecha: { gte: inicioDelMes(diaEnArgentina(ahora)) } } })

// GET /api/socio/inicio: lo que muestra la primera pantalla de la app
socioRouter.get('/inicio', async (req, res) => {
  const { socio } = req
  const ahora = new Date()
  await ponerAlDia()
  const [proxima, entrenamientos, ofertas] = await Promise.all([
    prisma.reserva.findFirst({
      where: { socioId: socio.id, estado: 'CONFIRMADA', clase: { estado: 'PROGRAMADA', inicio: { gt: ahora } } },
      orderBy: { clase: { inicio: 'asc' } },
      select: { clase: { select: { id: true, inicio: true, profe: true, actividad: { select: { nombre: true } } } } },
    }),
    entrenamientosDelMes(socio.id, ahora),
    ofertasDe(socio.id, ahora),
  ])
  res.json({
    ofertas,
    hoy: diaEnArgentina(ahora),
    socio: {
      nombre: socio.usuario.nombre,
      numero: socio.numero,
      plan: { nombre: socio.plan.nombre, incluyeClases: socio.plan.incluyeClases },
    },
    cuota: estadoCuota(diaDeBase(socio.venceEl), ahora),
    proximaClase: proxima && {
      id: proxima.clase.id,
      actividad: proxima.clase.actividad.nombre,
      profe: proxima.clase.profe,
      inicio: proxima.clase.inicio,
      dia: diaEnArgentina(proxima.clase.inicio),
    },
    entrenamientosDelMes: entrenamientos,
  })
})

// GET /api/socio/qr: los códigos de los próximos minutos y el último ingreso, para avisar en la app cuando recepción lo lee
socioRouter.get('/qr', async (req, res) => {
  const { socio } = req
  const ahora = new Date()
  const [ultimoIngreso, entrenamientos] = await Promise.all([
    prisma.ingreso.findFirst({ where: { socioId: socio.id }, orderBy: { fecha: 'desc' }, select: { id: true, fecha: true, permitido: true } }),
    entrenamientosDelMes(socio.id, ahora),
  ])
  // Son códigos para entrar: que no queden guardados en ningún intermediario
  res.set('Cache-Control', 'no-store').json({
    // La app compara con esta hora: funciona aunque el reloj del celular esté mal
    ahora: ahora.getTime(),
    codigos: codigosQr(SECRETO, socio.id, ahora),
    cuota: estadoCuota(diaDeBase(socio.venceEl), ahora),
    numero: socio.numero,
    ultimoIngreso,
    entrenamientosDelMes: entrenamientos,
    puedeSimular: MODO_DEMO,
  })
})

// POST /api/socio/simular-ingreso: solo en la demo, para probar sin una segunda pantalla con cámara
socioRouter.post('/simular-ingreso', async (req, res) => {
  if (!MODO_DEMO) return res.status(404).json({ error: 'No encontrado.' })
  const { pasa, motivo } = await registrarIngreso({ socioId: req.socio.id, medio: 'DEMO' })
  res.json({ pasa, motivo })
})

// GET /api/socio/cuota: cómo está, cuánto sale, los planes, si hay un pago en curso y los pagos anteriores.
// Antes de responder confirma con Mercado Pago los que quedaron abiertos.
socioRouter.get('/cuota', async (req, res) => {
  const { id } = req.socio
  await revisarPendientes(id)
  await revisarRenovacion(id)
  await ajustarRenovacion(id)
  const [socio, planes, pagos] = await Promise.all([
    prisma.socio.findUniqueOrThrow({ where: { id }, include: CON_PLANES }),
    prisma.plan.findMany({ orderBy: { orden: 'asc' } }),
    prisma.pago.findMany({ where: { socioId: id, estado: { in: ['APROBADO', 'PENDIENTE'] } }, orderBy: [{ creadoEn: 'desc' }, { id: 'desc' }], take: 12 }),
  ])
  res.json({
    hoy: diaEnArgentina(),
    cuota: estadoCuota(diaDeBase(socio.venceEl)),
    plan: { id: socio.plan.id, nombre: socio.plan.nombre, precio: socio.plan.precio },
    planSiguiente: siguientePublico(socio),
    planes: opcionesDePlan(socio, planes),
    alPagar: proximoPago(socio),
    renovacion: renovacionPublica(socio),
    renovacionDisponible: renovacionDisponible(),
    mercadoPago: mpActivo(),
    // Si después ya se pagó de otra forma, el link viejo no importa
    esperandoPago: pagos.some((p) => p.estado === 'PENDIENTE' && p.mpUrl && p.id > (socio.ultimoPagoId ?? 0)),
    esDemo: MODO_DEMO,
    pagos: pagos.filter((p) => p.estado === 'APROBADO').map((p) => ({
      id: p.id, dia: diaEnArgentina(p.creadoEn), monto: p.monto, plan: p.planNombre, tipo: p.tipo, medio: p.medio, automatico: p.automatico, hasta: p.hasta && diaDeBase(p.hasta),
    })),
  })
})

// Los errores esperados se muestran; los demás siguen su camino
function responderError(error, res) {
  if (error instanceof ErrorMercadoPago) {
    console.error(error.message)
    return res.status(502).json({ error: 'Mercado Pago no responde. Probá en unos minutos.' })
  }
  if (!(error instanceof ErrorDePago)) throw error
  res.status(409).json({ error: error.message })
}

// Con planId es pasar a un plan más caro (se paga la diferencia); sin él, la cuota del mes
function leerPlan(req, res, next) {
  const { planId } = req.body ?? {}
  if (planId !== undefined && !esId(planId)) return res.status(400).json({ error: 'Elegí un plan.' })
  next()
}

const limitarLinks = limitar({ maximo: 15, minutos: 15, mensaje: 'Probaste muchas veces seguidas. Esperá unos minutos.' })
const limitarCambios = limitar({ maximo: 60, minutos: 15, mensaje: 'Probaste muchas veces seguidas. Esperá unos minutos.' })

// POST /api/socio/cuota/plan: elige el plan del próximo pago, sin cobrar nada ahora
socioRouter.post('/cuota/plan', limitarCambios, async (req, res) => {
  if (!esId(req.body?.planId)) return res.status(400).json({ error: 'Elegí un plan.' })
  try {
    await elegirPlan(req.socio.id, req.body.planId)
    await ajustarRenovacion(req.socio.id)
    res.json({ ok: true })
  } catch (e) {
    responderError(e, res)
  }
})

// POST /api/socio/cuota/pagar: devuelve la dirección de Mercado Pago. El monto lo pone el servidor.
socioRouter.post('/cuota/pagar', limitarLinks, leerPlan, async (req, res) => {
  if (!mpActivo()) return res.status(503).json({ error: 'Por ahora la cuota se paga en recepción.' })
  try {
    res.json({ url: await linkDePago({ socioId: req.socio.id, planId: req.body?.planId }) })
  } catch (e) {
    responderError(e, res)
  }
})

// POST /api/socio/cuota/simular: solo en la demo, para probar el pago sin pasar por Mercado Pago
socioRouter.post('/cuota/simular', limitarCambios, leerPlan, async (req, res) => {
  if (!MODO_DEMO) return res.status(404).json({ error: 'No encontrado.' })
  try {
    // El vencimiento y el monto que tenía en pantalla: si toca dos veces, se paga una sola
    await cobrarAhora({ socioId: req.socio.id, planId: req.body?.planId, venceEl: String(req.body?.venceEl), monto: req.body?.monto, medio: 'DEMO' })
    await ajustarRenovacion(req.socio.id)
    res.status(201).json({ ok: true })
  } catch (e) {
    responderError(e, res)
  }
})

// ---------- Renovación automática ----------

// POST /api/socio/cuota/renovacion: la prende. Devuelve la dirección para autorizarla en Mercado Pago (null en la demo).
socioRouter.post('/cuota/renovacion', limitarLinks, async (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase()
  if (!MODO_DEMO && (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) return res.status(400).json({ error: 'Escribí el email de tu cuenta de Mercado Pago.' })
  try {
    res.status(201).json({ url: await prenderRenovacion({ socioId: req.socio.id, email }) })
  } catch (e) {
    responderError(e, res)
  }
})

socioRouter.delete('/cuota/renovacion', limitarCambios, async (req, res) => {
  try {
    await apagarRenovacion(req.socio.id)
    res.json({ ok: true })
  } catch (e) {
    responderError(e, res)
  }
})

// Solo en la demo: muestra qué pasa el día que se renueva
socioRouter.post('/cuota/renovacion/simular', limitarCambios, async (req, res) => {
  if (!MODO_DEMO) return res.status(404).json({ error: 'No encontrado.' })
  try {
    await simularRenovacion({ socioId: req.socio.id, venceEl: String(req.body?.venceEl) })
    await ajustarRenovacion(req.socio.id)
    res.status(201).json({ ok: true })
  } catch (e) {
    responderError(e, res)
  }
})
