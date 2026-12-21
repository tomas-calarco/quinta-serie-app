import { Router } from 'express'
import { prisma } from '../db.js'
import { limitar } from '../limite.js'
import { enviarPendientes, guardarAvisos } from '../avisos/avisos.js'
import { esId, leerNovedad } from '../validar.js'

// Se monta dentro de /api/panel: solo recepción
export const panelNovedadesRouter = Router()

panelNovedadesRouter.get('/novedades', async (req, res) => {
  const [novedades, socios] = await Promise.all([
    prisma.novedad.findMany({ orderBy: { id: 'desc' }, take: 30, include: { avisos: { select: { leidoEn: true } } } }),
    prisma.socio.count({ where: { activo: true } }),
  ])
  res.json({
    socios,
    novedades: novedades.map(({ avisos, ...n }) => ({ ...n, enviada: avisos.length, leida: avisos.filter((a) => a.leidoEn).length })),
  })
})

const limitarNovedades = limitar({ maximo: 10, minutos: 15, mensaje: 'Mandaste muchas novedades seguidas. Esperá unos minutos.' })
panelNovedadesRouter.post('/novedades', limitarNovedades, async (req, res) => {
  const { datos, error, campo } = leerNovedad(req.body)
  if (error) return res.status(400).json({ error, campo })
  await prisma.$transaction(async (tx) => {
    const { id } = await tx.novedad.create({ data: datos })
    const socios = await tx.socio.findMany({ where: { activo: true }, select: { id: true } })
    await guardarAvisos(tx, socios.map((s) => ({ socioId: s.id, tipo: 'NOVEDAD', clave: `novedad:${id}`, novedadId: id, ...datos })))
  })
  await enviarPendientes()
  res.status(201).json({ ok: true })
})

// También la saca de la bandeja de cada socio
panelNovedadesRouter.delete('/novedades/:novedad', async (req, res) => {
  const id = Number(req.params.novedad)
  if (!esId(id)) return res.status(404).json({ error: 'No encontramos esa novedad.' })
  await prisma.novedad.deleteMany({ where: { id } })
  res.json({ ok: true })
})
