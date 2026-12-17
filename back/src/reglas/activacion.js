import { createHmac, randomInt } from 'node:crypto'

// Código que recepción le da al socio para crear su contraseña, por ejemplo "K7MP-3XQ9".
// Sin 0, O, 1, I ni L: se dicta y se copia a mano sin confundirse.
const LETRAS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
const LARGO = 8

export function nuevoCodigoActivacion() {
  const c = Array.from({ length: LARGO }, () => LETRAS[randomInt(LETRAS.length)]).join('')
  return `${c.slice(0, 4)}-${c.slice(4)}`
}

// Huella del código para guardar y buscar en la base. Acepta minúsculas, espacios y sin guion. Vacío si no tiene la forma.
export function huellaActivacion(secreto, codigo) {
  const limpio = String(codigo ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')
  return limpio.length === LARGO ? createHmac('sha256', secreto).update(`activacion:${limpio}`).digest('hex') : null
}
