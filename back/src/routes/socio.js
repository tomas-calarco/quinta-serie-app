import { Router } from 'express'
import { prisma } from '../db.js'
import { requerirAuth, SECRETO } from '../auth.js'
import { MODO_DEMO } from '../config.js'
import { registrarIngreso } from '../ingresos.js'
import { estadoCuota } from '../reglas/cuota.js'
import { codigosQr } from '../reglas/qr.js'
import { diaDeBase, diaEnArgentina, inicioDelMes } from '../reglas/fechas.js'

export const socioRouter = Router()

// Todo lo de acá es del socio que inició sesión: su id sale del token, nunca de lo que manda el navegador
socioRouter.use(requerirAuth('SOCIO'), async (req, res, next) => {
  const socio = await prisma.socio.findUnique({
    where: { usuarioId: req.usuario.id },
    include: { plan: true, usuario: { select: { nombre: true } } },
  })
  if (!socio) return res.status(401).json({ error: 'Tu sesión venció. Volvé a entrar.' })
  req.socio = socio
  next()
})

const entrenamientosDelMes = (socioId, ahora) =>
  prisma.ingreso.count({ where: { socioId, permitido: true, fecha: { gte: inicioDelMes(diaEnArgentina(ahora)) } } })

// GET /api/socio/inicio: lo que muestra la primera pantalla de la app
socioRouter.get('/inicio', async (req, res) => {
  const { socio } = req
  const ahora = new Date()
  const [proxima, entrenamientos] = await Promise.all([
    prisma.reserva.findFirst({
      where: { socioId: socio.id, estado: 'CONFIRMADA', clase: { estado: 'PROGRAMADA', inicio: { gt: ahora } } },
      orderBy: { clase: { inicio: 'asc' } },
      select: { clase: { select: { id: true, inicio: true, profe: true, actividad: { select: { nombre: true } } } } },
    }),
    entrenamientosDelMes(socio.id, ahora),
  ])
  res.json({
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
