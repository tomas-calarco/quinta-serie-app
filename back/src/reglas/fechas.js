// Fechas en calendario de Argentina (UTC-3 todo el año, sin horario de verano).
// Un "día" es un texto "2026-12-29": así no cambia según la zona horaria del servidor.
const MS_DIA = 24 * 60 * 60 * 1000
const MS_ARGENTINA = -3 * 60 * 60 * 1000

const aTexto = (fecha) => fecha.toISOString().slice(0, 10)

// Qué día es en Argentina en un momento dado
export const diaEnArgentina = (momento = new Date()) => aTexto(new Date(momento.getTime() + MS_ARGENTINA))

// Prisma devuelve las columnas @db.Date como medianoche UTC de ese día
export const diaDeBase = (fecha) => aTexto(fecha)
export const diaParaBase = (dia) => new Date(`${dia}T00:00:00.000Z`)

export const sumarDias = (dia, n) => aTexto(new Date(diaParaBase(dia).getTime() + n * MS_DIA))
export const diasEntre = (desde, hasta) => Math.round((diaParaBase(hasta) - diaParaBase(desde)) / MS_DIA)

// 0 domingo … 6 sábado
export const diaDeLaSemana = (dia) => diaParaBase(dia).getUTCDay()

// El momento exacto de una hora de Argentina, por ejemplo ("2026-12-17", "19:00")
export const momentoEnArgentina = (dia, hora) => new Date(`${dia}T${hora}:00.000-03:00`)
export const inicioDelMes = (dia) => momentoEnArgentina(`${dia.slice(0, 7)}-01`, '00:00')

// Suma meses y conserva el día. Si el mes es más corto, usa su último día (31 de enero + 1 = 28 de febrero).
export function sumarMeses(dia, n) {
  const [a, m, d] = dia.split('-').map(Number)
  const ultimo = new Date(Date.UTC(a, m + n, 0)).getUTCDate()
  return aTexto(new Date(Date.UTC(a, m - 1 + n, Math.min(d, ultimo))))
}
