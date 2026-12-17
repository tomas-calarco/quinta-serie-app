import { REGLAS } from '../config.js'
import { estadoCuota } from './cuota.js'
import { diaEnArgentina, sumarMeses } from './fechas.js'

// Qué mes cubre un pago hecho ahora.
// - Al día o en gracia: sigue desde el vencimiento, así no se pierden ni se regalan días.
// - Si ya debía (no podía entrar): el mes arranca hoy.
// "puede" es false si ya tiene pago el mes que viene.
export function periodoDePago(venceEl, ahora = new Date()) {
  const { estado, diasRestantes } = estadoCuota(venceEl, ahora)
  const desde = estado === 'DEBE' ? diaEnArgentina(ahora) : venceEl
  return { desde, hasta: sumarMeses(desde, 1), puede: diasRestantes <= REGLAS.diasPagoAdelantado }
}
