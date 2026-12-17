import { Router } from 'express'
import { prisma } from '../db.js'
import { requerirAuth } from '../auth.js'
import { estadoCuota } from '../reglas/cuota.js'
import { diaDeBase, diaEnArgentina, inicioDelMes } from '../reglas/fechas.js'

export const socioRouter = Router()

// Todo lo de acá es del socio que inició sesión: su id sale del token, nunca de lo que manda el navegador
socioRouter.use(requerirAuth('SOCIO'), async (req, res, next) => {
  const socio = await prisma.socio.findUnique({
    where: { usuarioId: req.usuario.id },
    include: { plan: true, usuario: { select: { nombre: true } } },
  })
  if (!socio?.activo) return res.status(401).json({ error: 'Tu sesión venció. Volvé a entrar.' })
  req.socio = socio
  next()
})

// GET /api/socio/inicio: lo que muestra la primera pantalla de la app
socioRouter.get('/inicio', async (req, res) => {
  const { socio } = req
  const ahora = new Date()
  const [proxima, entrenamientosDelMes] = await Promise.all([
    prisma.reserva.findFirst({
      where: { socioId: socio.id, estado: 'CONFIRMADA', clase: { estado: 'PROGRAMADA', inicio: { gt: ahora } } },
      orderBy: { clase: { inicio: 'asc' } },
      select: { clase: { select: { id: true, inicio: true, profe: true, actividad: { select: { nombre: true } } } } },
    }),
    prisma.ingreso.count({ where: { socioId: socio.id, permitido: true, fecha: { gte: inicioDelMes(diaEnArgentina(ahora)) } } }),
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
    entrenamientosDelMes,
  })
})
