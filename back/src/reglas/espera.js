import { REGLAS } from '../config.js'
import { diaEnArgentina, momentoEnArgentina, sumarDias } from './fechas.js'

const MINUTO = 60 * 1000

// Hasta cuándo se guarda un lugar ofrecido ahora. De noche el reloj se frena, para que nadie lo pierda durmiendo.
export function plazoParaConfirmar(ahora) {
  const dia = diaEnArgentina(ahora)
  const abre = momentoEnArgentina(dia, REGLAS.pausaHasta)
  const cierra = momentoEnArgentina(dia, REGLAS.pausaDesde)
  const desde = Math.min(Math.max(ahora, abre), cierra)
  const hasta = desde + REGLAS.minutosConfirmar * MINUTO
  if (hasta <= cierra) return new Date(hasta)
  return new Date(momentoEnArgentina(sumarDias(dia, 1), REGLAS.pausaHasta).getTime() + (hasta - cierra))
}

// Un lugar que se libera se le guarda al primero de la lista hasta el momento que devuelve.
// null: falta poco para la clase, así que no se guarda y es del primero que lo toma.
export function guardarHasta(ahora, inicio) {
  if (inicio - ahora <= REGLAS.minutosParaTodos * MINUTO) return null
  const hasta = plazoParaConfirmar(ahora)
  return hasta < inicio ? hasta : null
}

export const cancelarHasta = (inicio) => new Date(inicio.getTime() - REGLAS.horasCancelar * 60 * MINUTO)

// Por qué un socio no puede anotarse en una clase, o null si puede. "cambiaEl": último día con el plan actual.
export function motivoNoReserva({ activo, cuota, plan, planSiguiente, cambiaEl }, diaClase) {
  if (!activo) return 'BAJA'
  if (!plan.incluyeClases) return 'PLAN'
  if (cuota.estado === 'DEBE') return 'DEBE'
  // Ese día ya va a tener otro plan
  if (planSiguiente && !planSiguiente.incluyeClases && diaClase > cambiaEl) return 'PLAN_SIGUIENTE'
  return null
}
