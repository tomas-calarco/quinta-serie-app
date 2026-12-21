import { Router } from 'express'
import { REGLAS } from '../config.js'
import { prisma } from '../db.js'
import { CON_PLANES, renovacionPublica } from '../pagos/planes.js'
import { estadoCuota } from '../reglas/cuota.js'
import { diaDeBase, diaEnArgentina, diaParaBase, momentoEnArgentina, sumarDias } from '../reglas/fechas.js'

// Resumen del día. Lo monta panel.js, que ya comprobó que es recepción.
export const panelResumenRouter = Router()

const QUIEN = { select: { id: true, numero: true, usuario: { select: { nombre: true } } } }
const corto = (s) => ({ id: s.id, numero: s.numero, nombre: s.usuario.nombre })

// Quiénes vinieron un día. Cada socio cuenta una vez, aunque haya entrado dos: vale su último ingreso.
const vinieron = (dia) =>
  prisma.ingreso.findMany({
    where: { permitido: true, fecha: { gte: momentoEnArgentina(dia, '00:00'), lt: momentoEnArgentina(sumarDias(dia, 1), '00:00') } },
    distinct: ['socioId'],
    orderBy: [{ fecha: 'desc' }, { id: 'desc' }],
    select: { fecha: true, socio: QUIEN },
  })

// El último día en que vino alguien, para comparar: el domingo está cerrado
async function anterior(hoy) {
  const ultimo = await prisma.ingreso.findFirst({
    where: { permitido: true, fecha: { lt: momentoEnArgentina(hoy, '00:00') } }, orderBy: { fecha: 'desc' }, select: { fecha: true },
  })
  if (!ultimo) return null
  const dia = diaEnArgentina(ultimo.fecha)
  return { dia, esAyer: dia === sumarDias(hoy, -1), vinieron: (await vinieron(dia)).length }
}

panelResumenRouter.get('/resumen', async (req, res) => {
  const ahora = new Date()
  const hoy = diaEnArgentina(ahora)
  const [deHoy, antes, socios] = await Promise.all([
    vinieron(hoy),
    anterior(hoy),
    prisma.socio.findMany({
      where: { activo: true, venceEl: { lte: diaParaBase(sumarDias(hoy, REGLAS.diasPorVencer)) } },
      orderBy: [{ venceEl: 'asc' }, { numero: 'asc' }],
      include: { ...CON_PLANES, usuario: { select: { nombre: true } } },
    }),
  ])
  const cuotas = socios.map((s) => ({ ...corto(s), cuota: estadoCuota(diaDeBase(s.venceEl), ahora), renovacion: renovacionPublica(s)?.estado ?? null }))
  res.json({
    hoy,
    vinieron: deHoy.map(({ fecha, socio }) => ({ ...corto(socio), fecha })),
    anterior: antes,
    vencidas: cuotas.filter((s) => s.cuota.estado !== 'AL_DIA'),
    porVencer: cuotas.filter((s) => s.cuota.estado === 'AL_DIA'),
    diasPorVencer: REGLAS.diasPorVencer,
  })
})
