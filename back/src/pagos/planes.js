import { prisma } from '../db.js'
import { diferenciaDePlan } from '../reglas/cambio-plan.js'
import { estadoCuota } from '../reglas/cuota.js'
import { diaDeBase, diaEnArgentina } from '../reglas/fechas.js'
import { periodoDePago } from '../reglas/periodo.js'

// Lo que hay que traer con el socio para usar las funciones de acá
export const CON_PLANES = { plan: true, planSiguiente: true, suscripciones: { where: { estado: { not: 'CANCELADA' } }, take: 1 } }

export const renovacionPublica = ({ suscripciones: [s] }) => s ? { estado: s.estado, url: s.estado === 'PENDIENTE' ? s.mpUrl : null } : null

// Con la renovación prendida no se paga a mano, salvo que se haya vencido sin poder cobrarse
export const seCobraSola = (socio, ahora = new Date()) =>
  socio.suscripciones[0]?.estado === 'ACTIVA' && estadoCuota(diaDeBase(socio.venceEl), ahora).estado === 'AL_DIA'

export const diferencia = (socio, plan, ahora = new Date()) =>
  diferenciaDePlan({ precioActual: socio.plan.precio, precioNuevo: plan.precio, diasRestantes: estadoCuota(diaDeBase(socio.venceEl), ahora).diasRestantes })

// La próxima cuota: con qué plan, cuánto y qué mes cubre
export function proximoPago(socio, ahora = new Date()) {
  const { id, nombre, precio } = socio.planSiguiente ?? socio.plan
  const periodo = periodoDePago(diaDeBase(socio.venceEl), ahora)
  return { ...periodo, puede: periodo.puede && !socio.planSiguienteDesde && !seCobraSola(socio, ahora), plan: { id, nombre, precio } }
}

// El plan al que va a pasar. "desde" viene solo si ya está pago: el último día con el plan actual.
export const siguientePublico = (socio) =>
  socio.planSiguiente && { id: socio.planSiguiente.id, nombre: socio.planSiguiente.nombre, desde: socio.planSiguienteDesde && diaDeBase(socio.planSiguienteDesde) }

// Los planes para elegir. "diferencia" es lo que cuesta pasar ahora, sin esperar al mes que viene. Vacío si hay un cambio ya pago que todavía no empezó.
export function opcionesDePlan(socio, planes, ahora = new Date()) {
  if (socio.planSiguienteDesde) return []
  return planes.map((p) => ({
    id: p.id, nombre: p.nombre, precio: p.precio, incluyeClases: p.incluyeClases,
    actual: p.id === socio.planId,
    elegido: p.id === (socio.planSiguienteId ?? socio.planId),
    diferencia: diferencia(socio, p, ahora),
  }))
}

// Cambia de plan a quienes ya lo pagaron y terminaron los días del anterior.
// Con una vez por día alcanza: un cambio siempre empieza en un día futuro.
let ultimoDia = ''
export async function ponerPlanesAlDia(hoy = diaEnArgentina()) {
  if (ultimoDia === hoy) return
  await prisma.$executeRaw`
    UPDATE "Socio" SET "planId" = "planSiguienteId", "planSiguienteId" = NULL, "planSiguienteDesde" = NULL
    WHERE "planSiguienteId" IS NOT NULL AND "planSiguienteDesde" < ${hoy}::date`
  ultimoDia = hoy
}

// Para ponerlo delante de las rutas que muestran o usan el plan
export async function aplicarPlanes(req, res, next) {
  await ponerPlanesAlDia()
  next()
}
