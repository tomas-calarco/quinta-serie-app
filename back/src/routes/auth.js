import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { prisma } from '../db.js'
import { firmarToken, requerirAuth } from '../auth.js'
import { limitar } from '../limite.js'

export const authRouter = Router()

const limitarIntentos = limitar({ maximo: 20, minutos: 15, mensaje: 'Demasiados intentos. Probá de nuevo en unos minutos.' })

// Si el email no existe se compara igual contra esto: así la respuesta tarda lo mismo y no se adivina qué emails hay
const HASH_DE_NADIE = bcrypt.hashSync('nadie', 10)

const conSocio = { socio: { select: { activo: true } } }
const usuarioPublico = (u) => ({ id: u.id, email: u.email, nombre: u.nombre, rol: u.rol })
const deBaja = (u) => u.rol === 'SOCIO' && !u.socio?.activo

authRouter.post('/login', limitarIntentos, async (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase()
  const password = String(req.body?.password ?? '')
  if (!email || !password) {
    return res.status(400).json({ error: 'Completá el email y la contraseña.' })
  }
  const usuario = await prisma.usuario.findUnique({ where: { email }, include: conSocio })
  const coincide = await bcrypt.compare(password, usuario?.passwordHash ?? HASH_DE_NADIE)
  if (!usuario || !coincide) {
    // Mismo mensaje si falla el email o la contraseña, para no dar pistas
    return res.status(401).json({ error: 'El email o la contraseña no coinciden.' })
  }
  if (deBaja(usuario)) {
    return res.status(403).json({ error: 'Tu cuenta está dada de baja. Hablá con recepción.' })
  }
  res.json({ token: firmarToken(usuario), usuario: usuarioPublico(usuario) })
})

authRouter.get('/yo', requerirAuth(), async (req, res) => {
  const usuario = await prisma.usuario.findUnique({ where: { id: req.usuario.id }, include: conSocio })
  if (!usuario || deBaja(usuario)) return res.status(401).json({ error: 'Tu sesión venció. Volvé a entrar.' })
  res.json({ usuario: usuarioPublico(usuario) })
})
