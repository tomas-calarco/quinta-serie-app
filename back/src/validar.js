// Validaciones de lo que llega del navegador. Cada una devuelve el mensaje para mostrar, o null si está bien.
export function errorDePassword(password) {
  if (password.length < 8) return 'La contraseña tiene que tener al menos 8 caracteres.'
  // bcrypt solo mira los primeros 72 bytes
  if (Buffer.byteLength(password) > 72) return 'La contraseña es demasiado larga.'
  return null
}

// Lee los datos de un socio. Solo devuelve los campos que vinieron: sirve para el alta y para editar.
export function leerFicha(body, { obligatorios = false } = {}) {
  const ficha = {}
  const vino = (campo) => obligatorios || body?.[campo] !== undefined
  if (vino('nombre')) {
    ficha.nombre = String(body?.nombre ?? '').trim().replace(/\s+/g, ' ')
    if (ficha.nombre.length < 2 || ficha.nombre.length > 80) return { error: 'Escribí el nombre y apellido.', campo: 'nombre' }
  }
  if (vino('email')) {
    ficha.email = String(body?.email ?? '').trim().toLowerCase()
    if (ficha.email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ficha.email)) return { error: 'Revisá el email: tiene que ser como nombre@correo.com.', campo: 'email' }
  }
  if (vino('planId')) {
    ficha.planId = Number(body?.planId)
    if (!esId(ficha.planId)) return { error: 'Elegí un plan.', campo: 'planId' }
  }
  return { ficha }
}

export const esId = (n) => Number.isInteger(n) && n > 0 && n < 2 ** 31

const limpio = (texto) => String(texto ?? '').trim().replace(/\s+/g, ' ')

// Lo que se puede cambiar de una clase
export function leerClase(body) {
  const profe = limpio(body?.profe)
  const { cupo } = body ?? {}
  if (profe.length < 2 || profe.length > 40) return { error: 'Escribí quién da la clase.', campo: 'profe' }
  if (!Number.isInteger(cupo) || cupo < 1 || cupo > 100) return { error: 'El cupo tiene que ser un número entre 1 y 100.', campo: 'cupo' }
  return { datos: { profe, cupo } }
}

// Una novedad para todos los socios
export function leerNovedad(body) {
  const titulo = limpio(body?.titulo)
  // En el texto se respetan los saltos de línea
  const texto = String(body?.texto ?? '').replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
  if (titulo.length < 3 || titulo.length > 60) return { error: 'Escribí un título de hasta 60 letras.', campo: 'titulo' }
  if (texto.length < 3 || texto.length > 500) return { error: 'Escribí el texto, de hasta 500 letras.', campo: 'texto' }
  return { datos: { titulo, texto } }
}

// Un horario nuevo: la misma clase, a la misma hora, uno o más días por semana (0 domingo … 6 sábado)
export function leerHorario(body) {
  const actividad = limpio(body?.actividad)
  if (actividad.length < 2 || actividad.length > 30) return { error: 'Escribí el nombre de la clase.', campo: 'actividad' }
  const dias = Array.isArray(body?.dias) ? [...new Set(body.dias)] : []
  if (!dias.length || !dias.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)) return { error: 'Elegí al menos un día.', campo: 'dias' }
  const hora = String(body?.hora ?? '')
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) return { error: 'Elegí la hora.', campo: 'hora' }
  const { datos, ...mal } = leerClase(body)
  return datos ? { datos: { actividad, dias, hora, ...datos } } : mal
}
