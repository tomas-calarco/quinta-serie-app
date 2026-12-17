// Cuánto cuesta pasar ahora a otro plan, en pesos. null si no se paga nada ahora: el cambio va con el próximo pago.
// - Solo se cobra si está al día, le quedan días y el plan nuevo es más caro.
// - Son los días que quedan sobre un mes de 30, redondeado a $100.
export function diferenciaDePlan({ precioActual, precioNuevo, diasRestantes }) {
  if (diasRestantes <= 0 || precioNuevo <= precioActual) return null
  return Math.max(100, Math.round(((precioNuevo - precioActual) * diasRestantes) / 30 / 100) * 100)
}
