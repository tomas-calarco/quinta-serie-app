import { Router } from 'express'
import { prisma } from '../db.js'
import { limitar } from '../limite.js'
import { tokenPushValido } from '../avisos/avisos.js'
import { diaEnArgentina } from '../reglas/fechas.js'
import { esId } from '../validar.js'

// Se monta dentro de /api/socio: acá req.socio ya es el que inició sesión
export const socioAvisosRouter = Router()

const CUANTOS = 30

socioAvisosRouter.get('/', async (req, res) => {
  const avisos = await prisma.aviso.findMany({ where: { socioId: req.socio.id }, orderBy: [{ creadoEn: 'desc' }, { id: 'desc' }], take: CUANTOS })
  res.json({
    hoy: diaEnArgentina(),
    avisos: avisos.map((a) => ({ id: a.id, tipo: a.tipo, titulo: a.titulo, texto: a.texto, dia: diaEnArgentina(a.creadoEn), creadoEn: a.creadoEn, leido: a.leidoEn !== null })),
  })
})

// Para el número de la pestaña
socioAvisosRouter.get('/sin-leer', async (req, res) => {
  res.json({ sinLeer: await prisma.aviso.count({ where: { socioId: req.socio.id, leidoEn: null } }) })
})

// Marca como leídos los que ya vio: hasta "hasta", por si entró uno nuevo mientras tanto
socioAvisosRouter.post('/leidos', async (req, res) => {
  const hasta = req.body?.hasta
  if (!esId(hasta)) return res.status(400).json({ error: 'No entendimos el pedido.' })
  await prisma.aviso.updateMany({ where: { socioId: req.socio.id, leidoEn: null, id: { lte: hasta } }, data: { leidoEn: new Date() } })
  res.json({ ok: true })
})

// El celular que recibe las notificaciones de esta cuenta
const limitarDispositivos = limitar({ maximo: 20, minutos: 15, mensaje: 'Hiciste muchos cambios seguidos. Esperá unos minutos.' })
socioAvisosRouter.post('/dispositivo', limitarDispositivos, async (req, res) => {
  const token = req.body?.token
  if (!tokenPushValido(token)) return res.status(400).json({ error: 'Ese dispositivo no es válido.' })
  const { usuarioId } = req.socio
  await prisma.dispositivo.upsert({ where: { token }, create: { token, usuarioId }, update: { usuarioId } })
  res.json({ ok: true })
})
socioAvisosRouter.delete('/dispositivo', limitarDispositivos, async (req, res) => {
  await prisma.dispositivo.deleteMany({ where: { token: String(req.body?.token ?? ''), usuarioId: req.socio.usuarioId } })
  res.json({ ok: true })
})
