// Siempre en hora de Argentina, aunque la compu esté configurada en otra zona
const zona = { timeZone: 'America/Argentina/Buenos_Aires' }
const hora = new Intl.DateTimeFormat('es-AR', { ...zona, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const diaYHora = new Intl.DateTimeFormat('es-AR', { ...zona, weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const diaMes = new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', day: 'numeric', month: 'long' })
const diaMesLocal = new Intl.DateTimeFormat('es-AR', { ...zona, day: 'numeric', month: 'long' })

export const aHora = (momento) => hora.format(new Date(momento))
export const aDiaYHora = (momento) => diaYHora.format(new Date(momento))
// Para un momento exacto: en qué día cae en Argentina
export const aDiaDelMes = (momento) => diaMesLocal.format(new Date(momento))
// Para un día suelto, "2026-12-29": "29 de diciembre"
export const aDia = (dia) => diaMes.format(new Date(`${dia}T00:00:00Z`))

const diaDeSemana = new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', weekday: 'long', day: 'numeric' })
// Para un día suelto: "Jueves 17"
export function aDiaDeSemana(dia) {
  const texto = diaDeSemana.format(new Date(`${dia}T00:00:00Z`)).replace(',', '')
  return texto[0].toUpperCase() + texto.slice(1)
}

const mesYAnio = new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', month: 'long', year: 'numeric' })
// Para un mes, "2026-12": "diciembre de 2026"
export const aMes = (mes) => mesYAnio.format(new Date(`${mes}-01T00:00:00Z`))
export function sumarMes(mes, n) {
  const [a, m] = mes.split('-').map(Number)
  return new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 7)
}

export const dias = (n) => (n === 1 ? '1 día' : `${n} días`)
