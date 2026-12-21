// Datos de ejemplo de la demo. Todo inventado (PLACEHOLDER): personas, precios, profes y horarios.
// Los días se cuentan desde hoy, así la demo siempre se ve actual.

// Cuentas demo PÚBLICAS para probar la app (no son secretos: están en el README).
export const PASSWORD_DEMO = 'demo1234'
export const RECEPCION = { email: 'recepcion@quinta-serie.test', nombre: 'Recepción' }

export const PLANES = [
  { nombre: 'Musculación', precio: 28000, incluyeClases: false, orden: 1 }, // PLACEHOLDER
  { nombre: 'Pase libre', precio: 38000, incluyeClases: true, orden: 2 }, // PLACEHOLDER
]

// venceEn: días desde hoy (negativo: ya venció). entrena: qué días de la semana viene (0 domingo … 6 sábado).
export const SOCIOS_DEMO = [
  { email: 'lucia@quinta-serie.test', nombre: 'Lucía Ferreyra', numero: 148, plan: 'Pase libre', venceEn: 12, entrena: [1, 2, 3, 4, 5] },
  { email: 'bruno@quinta-serie.test', nombre: 'Bruno Sosa', numero: 152, plan: 'Musculación', venceEn: -2, entrena: [1, 3, 5] },
  { email: 'carla@quinta-serie.test', nombre: 'Carla Medina', numero: 97, plan: 'Pase libre', venceEn: -11, entrena: [2, 4] },
]

// Socios que llenan las clases y las listas del panel: [nombre, número, en cuántos días vence, plan]. No pueden entrar a la app.
// Los de Musculación van al final: no se anotan en clases.
export const SOCIOS_DE_RELLENO = [
  ['Ana Ejemplo', 12, 3], ['Diego Ejemplo', 25, 20], ['Elena Ejemplo', 31, 8], ['Fede Ejemplo', 44, 1],
  ['Gabi Ejemplo', 58, 15], ['Hugo Ejemplo', 63, 27], ['Ivana Ejemplo', 71, 0], ['Juan Ejemplo', 86, 5],
  ['Karina Ejemplo', 103, 18], ['Leo Ejemplo', 119, 10],
  ['Mora Ejemplo', 127, 15, 'Musculación'],
].map(([nombre, numero, venceEn, plan = 'Pase libre']) => ({
  email: `${nombre.split(' ')[0].toLowerCase()}@relleno.quinta-serie.test`,
  nombre, numero, venceEn, plan,
  entrena: [(numero % 5) + 1, ((numero + 2) % 5) + 1],
}))

const LUNES_A_VIERNES = [1, 2, 3, 4, 5]
export const HORARIOS = [
  { actividad: 'Funcional', hora: '08:00', profe: 'Marcos', cupo: 12, dias: LUNES_A_VIERNES },
  { actividad: 'Yoga', hora: '18:00', profe: 'Inés', cupo: 12, dias: LUNES_A_VIERNES },
  { actividad: 'Funcional', hora: '19:00', profe: 'Marcos', cupo: 12, dias: LUNES_A_VIERNES },
  { actividad: 'Spinning', hora: '20:00', profe: 'Dani', cupo: 8, dias: LUNES_A_VIERNES },
  { actividad: 'Funcional', hora: '10:00', profe: 'Marcos', cupo: 12, dias: [6] },
  { actividad: 'Spinning', hora: '11:00', profe: 'Dani', cupo: 8, dias: [6] },
]
// Cuántos socios de relleno se anotan en cada actividad. Spinning queda completa y con lista de espera.
export const ANOTADOS = { Funcional: 7, Yoga: 6, Spinning: 10 }

// Novedades del gimnasio. "hace": días desde que se mandó. PLACEHOLDER.
export const NOVEDADES = [
  { hace: 9, titulo: 'Bicis nuevas en Spinning', texto: 'Cambiamos las ocho bicis del salón. Si no sabés cómo regular el asiento, preguntale a Dani antes de empezar.' },
  { hace: 1, titulo: 'Horario de las fiestas', texto: 'El 24 y el 31 de diciembre abrimos de 8 a 13. El 25 y el 1 de enero está cerrado.' },
]
