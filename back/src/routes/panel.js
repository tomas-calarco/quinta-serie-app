import { Router } from 'express'
import { prisma } from '../db.js'
import { requerirAuth, SECRETO } from '../auth.js'
import { MODO_DEMO, REGLAS } from '../config.js'
import { SOCIOS_DEMO } from '../demo/datos.js'
import { autorizarIngreso, registrarIngreso } from '../ingresos.js'
import { limitar } from '../limite.js'
import { huellaActivacion, nuevoCodigoActivacion } from '../reglas/activacion.js'
import { estadoCuota } from '../reglas/cuota.js'
import { diaDeBase, diaEnArgentina, diaParaBase, momentoEnArgentina } from '../reglas/fechas.js'
import { leerQr } from '../reglas/qr.js'
import { esId, leerFicha } from '../validar.js'

// Todo lo del panel es solo para recepción
export const panelRouter = Router()
panelRouter.use(requerirAuth('RECEPCION'))

panelRouter.param('id', (req, res, next, valor) => {
  req.idPedido = Number(valor)
  if (!esId(req.idPedido)) return res.status(404).json({ error: 'No encontrado.' })
  next()
})

// ---------- Ingreso ----------

panelRouter.post('/ingresos/qr', async (req, res) => {
  const { socioId, error } = leerQr(SECRETO, String(req.body?.codigo ?? ''))
  const resultado = error ? null : await registrarIngreso({ socioId, medio: 'QR' })
  res.json(resultado ?? { pasa: false, motivo: error ?? 'INVALIDO', socio: null, cuota: null, ingresoId: null, ultimoIngreso: null })
})

panelRouter.post('/ingresos/manual', async (req, res) => {
  const socioId = Number(req.body?.socioId)
  const resultado = esId(socioId) ? await registrarIngreso({ socioId, medio: 'MANUAL' }) : null
  if (!resultado) return res.status(404).json({ error: 'No encontramos a ese socio.' })
  res.json(resultado)
})

panelRouter.post('/ingresos/:id/autorizar', async (req, res) => {
  const listo = await autorizarIngreso({ ingresoId: req.idPedido, usuarioId: req.usuario.id })
  if (!listo) return res.status(409).json({ error: 'Ya no se puede autorizar este ingreso. Volvé a registrarlo.' })
  res.json({ ok: true })
})

// Los últimos de hoy, los más nuevos primero
panelRouter.get('/ingresos', async (req, res) => {
  const desde = momentoEnArgentina(diaEnArgentina(), '00:00')
  const [ingresos, entraron] = await Promise.all([
    prisma.ingreso.findMany({
      where: { fecha: { gte: desde } },
      orderBy: [{ fecha: 'desc' }, { id: 'desc' }],
      take: 20,
      include: { socio: { select: { id: true, numero: true, usuario: { select: { nombre: true } } } }, autorizadoPor: { select: { nombre: true } } },
    }),
    prisma.ingreso.count({ where: { fecha: { gte: desde }, permitido: true } }),
  ])
  res.json({
    entraron,
    ingresos: ingresos.map((i) => ({
      id: i.id, fecha: i.fecha, permitido: i.permitido, estadoCuota: i.estadoCuota, medio: i.medio,
      autorizadoPor: i.autorizadoPor?.nombre ?? null,
      socio: { id: i.socio.id, numero: i.socio.numero, nombre: i.socio.usuario.nombre },
    })),
  })
})

// ---------- Socios ----------

const conDatos = { plan: { select: { id: true, nombre: true } }, usuario: { select: { nombre: true, email: true, passwordHash: true, activacionVenceEl: true } } }

const esCuentaDemo = (email) => MODO_DEMO && SOCIOS_DEMO.some((s) => s.email === email)

// La contraseña (aunque esté hasheada) nunca sale del servidor: solo se dice si la cuenta está activada
const socioPublico = (s) => ({
  id: s.id, numero: s.numero, nombre: s.usuario.nombre, email: s.usuario.email, plan: s.plan, activo: s.activo,
  cuota: estadoCuota(diaDeBase(s.venceEl)),
  cuenta: { activada: Boolean(s.usuario.passwordHash), codigoVenceEl: s.usuario.activacionVenceEl, demo: esCuentaDemo(s.usuario.email) },
})

function generarActivacion() {
  const codigo = nuevoCodigoActivacion()
  const activacionVenceEl = new Date(Date.now() + REGLAS.diasActivacion * 24 * 60 * 60_000)
  return { codigo, datos: { activacionHash: huellaActivacion(SECRETO, codigo), activacionVenceEl } }
}

// Las tres cuentas públicas de la demo no se tocan: si alguien les cambia la contraseña, los demás no pueden probar
async function buscarEditable(req, res, next) {
  const socio = await prisma.socio.findUnique({ where: { id: req.idPedido }, include: conDatos })
  if (!socio) return res.status(404).json({ error: 'No encontramos a ese socio.' })
  if (esCuentaDemo(socio.usuario.email)) {
    return res.status(403).json({ error: 'Es una cuenta de prueba compartida y no se puede cambiar. Probá con otro socio o creá uno nuevo.' })
  }
  req.socio = socio
  next()
}

// Si choca un dato único (el email), lo dice. Cualquier otro error sigue su camino.
function responderRepetido(error, res) {
  if (error.code !== 'P2002') throw error
  res.status(409).json({ error: 'Ya hay una cuenta con ese email.', campo: 'email' })
}

panelRouter.get('/planes', async (req, res) => {
  res.json({ planes: await prisma.plan.findMany({ orderBy: { orden: 'asc' }, select: { id: true, nombre: true, precio: true } }) })
})

panelRouter.get('/socios', async (req, res) => {
  const socios = await prisma.socio.findMany({ include: conDatos, orderBy: { usuario: { nombre: 'asc' } } })
  res.json({ socios: socios.map(socioPublico) })
})

panelRouter.get('/socios/:id', async (req, res) => {
  const socio = await prisma.socio.findUnique({ where: { id: req.idPedido }, include: conDatos })
  if (!socio) return res.status(404).json({ error: 'No encontramos a ese socio.' })
  const ingresos = await prisma.ingreso.findMany({
    where: { socioId: socio.id }, orderBy: { fecha: 'desc' }, take: 8,
    select: { id: true, fecha: true, permitido: true, estadoCuota: true, medio: true, autorizadoPor: { select: { nombre: true } } },
  })
  res.json({ socio: socioPublico(socio), ingresos: ingresos.map((i) => ({ ...i, autorizadoPor: i.autorizadoPor?.nombre ?? null })) })
})

const limitarAltas = limitar({ maximo: 30, minutos: 15, mensaje: 'Cargaste muchos socios seguidos. Probá de nuevo en unos minutos.' })

// Alta: crea la cuenta sin contraseña y devuelve, una sola vez, el código para activarla
panelRouter.post('/socios', limitarAltas, async (req, res) => {
  const { ficha, error, campo } = leerFicha(req.body, { obligatorios: true })
  if (error) return res.status(400).json({ error, campo })
  const { nombre, email, planId } = ficha
  if (!(await prisma.plan.findUnique({ where: { id: planId } }))) return res.status(400).json({ error: 'Elegí un plan.', campo: 'planId' })
  const { codigo, datos } = generarActivacion()
  try {
    const socio = await prisma.$transaction(async (tx) => {
      // De a un alta por vez, para que dos socios no reciban el mismo número
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(515153)`
      const { _max } = await tx.socio.aggregate({ _max: { numero: true } })
      return tx.socio.create({
        data: {
          numero: (_max.numero ?? 0) + 1,
          // Empieza hoy: puede entrar hoy y los días de gracia hasta que se cargue el primer pago
          venceEl: diaParaBase(diaEnArgentina()),
          plan: { connect: { id: planId } },
          usuario: { create: { nombre, email, rol: 'SOCIO', ...datos } },
        },
        include: conDatos,
      })
    })
    res.status(201).json({ socio: socioPublico(socio), codigo })
  } catch (e) {
    responderRepetido(e, res)
  }
})

// Cambia los datos, o da de baja y reactiva con { activo }
panelRouter.patch('/socios/:id', buscarEditable, async (req, res) => {
  const { ficha, error, campo } = leerFicha(req.body)
  if (error) return res.status(400).json({ error, campo })
  const { nombre, email, planId } = ficha
  if (planId && !(await prisma.plan.findUnique({ where: { id: planId } }))) return res.status(400).json({ error: 'Elegí un plan.', campo: 'planId' })
  const activo = typeof req.body?.activo === 'boolean' ? req.body.activo : undefined
  try {
    const socio = await prisma.socio.update({
      where: { id: req.socio.id },
      data: { plan: planId ? { connect: { id: planId } } : undefined, activo, usuario: { update: { nombre, email } } },
      include: conDatos,
    })
    res.json({ socio: socioPublico(socio) })
  } catch (e) {
    responderRepetido(e, res)
  }
})

// Código nuevo: para quien lo perdió o se olvidó la contraseña. La contraseña anterior sigue sirviendo hasta que lo use.
panelRouter.post('/socios/:id/codigo', buscarEditable, async (req, res) => {
  if (!req.socio.activo) return res.status(409).json({ error: 'El socio está dado de baja. Reactivalo primero.' })
  const { codigo, datos } = generarActivacion()
  await prisma.usuario.update({ where: { id: req.socio.usuarioId }, data: datos })
  res.json({ codigo, venceEl: datos.activacionVenceEl })
})
