import { REGLAS } from '../config.js'
import { diaEnArgentina, diasEntre, sumarDias } from './fechas.js'

// Cómo está la cuota de un socio. Es la única regla que deciden el QR, las reservas y los avisos.
// - AL_DIA: hasta el día del vencimiento, inclusive.
// - GRACIA: los días siguientes que permite el gimnasio. Entra, con aviso.
// - DEBE: después. No entra ni reserva.
export function estadoCuota(venceEl, ahora = new Date()) {
  const diasRestantes = diasEntre(diaEnArgentina(ahora), venceEl)
  const estado = diasRestantes >= 0 ? 'AL_DIA' : diasRestantes >= -REGLAS.diasGracia ? 'GRACIA' : 'DEBE'
  return { estado, venceEl, graciaHasta: sumarDias(venceEl, REGLAS.diasGracia), diasRestantes }
}
