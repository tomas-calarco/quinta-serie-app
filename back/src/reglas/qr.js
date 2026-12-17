import { createHmac, timingSafeEqual } from 'node:crypto'
import { REGLAS } from '../config.js'

// Código del QR de ingreso: "QS1.<socio>.<ventana>.<firma>".
// El tiempo se divide en ventanas de 20 segundos y cada código sirve solo en la suya (y la siguiente).
// Lo firma el servidor: sin la clave no se puede inventar uno ni cambiarle el número de socio.
const MS_VENTANA = REGLAS.segundosQr * 1000

const firmar = (secreto, socioId, ventana) =>
  createHmac('sha256', secreto).update(`qr-ingreso:${socioId}:${ventana}`).digest('base64url').slice(0, 22)

const armar = (secreto, socioId, ventana) => `QS1.${socioId}.${ventana}.${firmar(secreto, socioId, ventana)}`

// Los códigos desde ahora hasta unos minutos más adelante, con el momento en que se muestra cada uno
export function codigosQr(secreto, socioId, ahora = new Date()) {
  const primera = Math.floor(ahora.getTime() / MS_VENTANA)
  const cantidad = Math.ceil((REGLAS.minutosQrAdelantados * 60_000) / MS_VENTANA)
  return Array.from({ length: cantidad }, (_, i) => ({
    codigo: armar(secreto, socioId, primera + i),
    desde: (primera + i) * MS_VENTANA,
    hasta: (primera + i + 1) * MS_VENTANA,
  }))
}

// Devuelve { socioId } si el código es auténtico y vigente, o { error: 'INVALIDO' | 'VENCIDO' }
export function leerQr(secreto, codigo, ahora = new Date()) {
  const partes = /^QS1\.(\d{1,9})\.(\d{1,12})\.([\w-]{22})$/.exec(codigo)
  if (!partes) return { error: 'INVALIDO' }
  const socioId = Number(partes[1])
  const ventana = Number(partes[2])
  if (!timingSafeEqual(Buffer.from(partes[3]), Buffer.from(firmar(secreto, socioId, ventana)))) return { error: 'INVALIDO' }
  const actual = Math.floor(ahora.getTime() / MS_VENTANA)
  return ventana === actual || ventana === actual - 1 ? { socioId } : { error: 'VENCIDO' }
}
