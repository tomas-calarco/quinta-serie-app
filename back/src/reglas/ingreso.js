import { REGLAS } from '../config.js'

// Decide si un socio puede entrar. "cuota" es lo que devuelve estadoCuota().
// El motivo explica la decisión: AL_DIA, GRACIA, DEBE, REPETIDO (acaba de entrar) o BAJA.
export function decidirIngreso({ activo, cuota, ultimoIngreso, ahora = new Date() }) {
  if (!activo) return { pasa: false, motivo: 'BAJA' }
  if (ultimoIngreso && ahora - ultimoIngreso < REGLAS.minutosEntreIngresos * 60_000) return { pasa: false, motivo: 'REPETIDO' }
  return { pasa: cuota.estado !== 'DEBE', motivo: cuota.estado }
}
