import { REGLAS } from '../config.js'
import { prisma } from '../db.js'
import { avanzarVencidas } from '../clases/reservas.js'
import { avisoDeCuota, avisoRecordatorio, momentoRecordatorio } from '../reglas/avisos.js'
import { cancelarHasta } from '../reglas/espera.js'
import { diaDeBase, diaEnArgentina, diaParaBase, momentoEnArgentina, sumarDias } from '../reglas/fechas.js'
import { enviarPendientes, guardarAvisos } from './avisos.js'

const HORA = 60 * 60 * 1000

// Lo que el gimnasio hace solo con el paso del tiempo. Todo se puede repetir sin problema.

// Avisos de cuota del día, desde la mañana
export async function avisarCuotas(ahora = new Date()) {
  const hoy = diaEnArgentina(ahora)
  if (ahora < momentoEnArgentina(hoy, REGLAS.horaAvisoCuota)) return
  const dias = [sumarDias(hoy, REGLAS.diasAvisoCuota), hoy, sumarDias(hoy, -REGLAS.diasGracia)]
  const socios = await prisma.socio.findMany({
    where: { activo: true, venceEl: { in: dias.map(diaParaBase) } }, select: { id: true, venceEl: true, suscripciones: { where: { estado: 'ACTIVA' }, select: { id: true }, take: 1 } },
  })
  await guardarAvisos(prisma, socios.flatMap((s) => {
    const aviso = avisoDeCuota({ venceEl: diaDeBase(s.venceEl), seRenueva: s.suscripciones.length > 0 }, hoy)
    return aviso ? [{ socioId: s.id, ...aviso }] : []
  }))
}

// Recuerda las clases reservadas cuando todavía se pueden cancelar
export async function recordarClases(ahora = new Date()) {
  const clases = await prisma.clase.findMany({
    where: { estado: 'PROGRAMADA', inicio: { gt: ahora, lt: new Date(ahora.getTime() + 24 * HORA) } },
    include: { actividad: { select: { nombre: true } }, reservas: { where: { estado: 'CONFIRMADA' }, select: { socioId: true, anotadoEn: true } } },
  })
  await guardarAvisos(prisma, clases.flatMap((c) => {
    const momento = momentoRecordatorio(c.inicio)
    const limite = cancelarHasta(c.inicio)
    if (ahora < momento || ahora >= limite) return []
    // Quien reservó después de esa hora no necesita que se lo recuerden
    return c.reservas.filter((r) => r.anotadoEn < momento).map((r) => ({ socioId: r.socioId, ...avisoRecordatorio(c, limite) }))
  }))
}

export async function hacerTareas(ahora = new Date()) {
  await avanzarVencidas(ahora)
  await avisarCuotas(ahora)
  await recordarClases(ahora)
  await enviarPendientes(ahora)
}

// Al usar la app también se ponen al día: la lista de espera siempre, el resto como mucho una vez por minuto
let ultima = 0
export async function ponerAlDia() {
  if (Date.now() - ultima < 60_000) return avanzarVencidas()
  ultima = Date.now()
  await hacerTareas()
}
