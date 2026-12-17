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
