import jwt from 'jsonwebtoken'
import { prisma } from './db.js'

// Clave del servidor. Firma las sesiones, el QR y los códigos de activación (cada uno con su propio prefijo).
export const SECRETO = process.env.JWT_SECRET
if (!SECRETO || SECRETO.length < 32) {
  throw new Error('Falta JWT_SECRET en el .env (mínimo 32 caracteres). Mirá .env.example.')
}

export function firmarToken(usuario) {
  return jwt.sign({}, SECRETO, { subject: String(usuario.id), expiresIn: '7d' })
}

// Middleware: exige un token válido y, si se pasan roles, que el usuario tenga uno de ellos.
// El rol, la baja y el cambio de contraseña se miran en la base en cada pedido: valen al instante.
export function requerirAuth(...roles) {
  return async (req, res, next) => {
    const [tipo, token] = (req.headers.authorization ?? '').split(' ')
    if (tipo !== 'Bearer' || !token) {
      return res.status(401).json({ error: 'Tenés que iniciar sesión.' })
    }
    const vencida = () => res.status(401).json({ error: 'Tu sesión venció. Volvé a entrar.' })
    let datos
    try {
      datos = jwt.verify(token, SECRETO, { algorithms: ['HS256'] })
    } catch {
      return vencida()
    }
    const usuario = await prisma.usuario.findUnique({
      where: { id: Number(datos.sub) },
      select: { id: true, email: true, nombre: true, rol: true, accesoDesde: true, socio: { select: { activo: true } } },
    })
    if (!usuario || deBaja(usuario)) return vencida()
    // "iat" es cuándo se abrió la sesión, en segundos
    if (datos.iat < Math.floor(usuario.accesoDesde.getTime() / 1000)) return vencida()
    if (roles.length && !roles.includes(usuario.rol)) {
      return res.status(403).json({ error: 'No tenés permiso para ver esto.' })
    }
    req.usuario = { id: usuario.id, email: usuario.email, nombre: usuario.nombre, rol: usuario.rol }
    next()
  }
}

export const deBaja = (u) => u.rol === 'SOCIO' && !u.socio?.activo
