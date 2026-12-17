import { randomBytes } from 'node:crypto'
import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { prisma } from '../db.js'
import { deBaja, firmarToken, requerirAuth, SECRETO } from '../auth.js'
import { limitar } from '../limite.js'
import { huellaActivacion } from '../reglas/activacion.js'
import { errorDePassword } from '../validar.js'

export const authRouter = Router()

const mensaje = 'Demasiados intentos. Probá de nuevo en unos minutos.'
const limitarIntentos = limitar({ maximo: 20, minutos: 15, mensaje })
const limitarActivacion = limitar({ maximo: 10, minutos: 15, mensaje })

// Si el email no existe se compara igual contra esto: así la respuesta tarda lo mismo y no se adivina qué emails hay
const HASH_DE_NADIE = bcrypt.hashSync(randomBytes(32).toString('hex'), 10)

const conSocio = { socio: { select: { activo: true } } }
const usuarioPublico = (u) => ({ id: u.id, email: u.email, nombre: u.nombre, rol: u.rol })

authRouter.post('/login', limitarIntentos, async (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase()
  const password = String(req.body?.password ?? '')
  if (!email || !password) {
    return res.status(400).json({ error: 'Completá el email y la contraseña.' })
  }
  const usuario = await prisma.usuario.findUnique({ where: { email }, include: conSocio })
  const coincide = await bcrypt.compare(password, usuario?.passwordHash ?? HASH_DE_NADIE)
  // Sin passwordHash la cuenta todavía no se activó: no entra con ninguna contraseña
  if (!usuario?.passwordHash || !coincide) {
    // Mismo mensaje si falla el email o la contraseña, para no dar pistas
    return res.status(401).json({ error: 'El email o la contraseña no coinciden.' })
  }
  if (deBaja(usuario)) {
    return res.status(403).json({ error: 'Tu cuenta está dada de baja. Hablá con recepción.' })
  }
  res.json({ token: firmarToken(usuario), usuario: usuarioPublico(usuario) })
})

// POST /api/auth/activar: el socio crea su contraseña con el código que le dio recepción
authRouter.post('/activar', limitarActivacion, async (req, res) => {
  const password = String(req.body?.password ?? '')
  const activacionHash = huellaActivacion(SECRETO, req.body?.codigo)
  const error = errorDePassword(password)
  if (error) return res.status(400).json({ error })
  const noSirve = () => res.status(400).json({ error: 'El código no sirve o ya venció. Pedile uno nuevo a recepción.' })
  if (!activacionHash) return noSirve()

  const usuario = await prisma.usuario.findUnique({ where: { activacionHash }, include: conSocio })
  if (!usuario || deBaja(usuario)) return noSirve()
  const passwordHash = await bcrypt.hash(password, 10)
  const ahora = new Date()
  // Se busca y se borra el código en un solo paso: si llegan dos pedidos juntos, sirve uno solo
  const { count } = await prisma.usuario.updateMany({
    where: { id: usuario.id, activacionHash, activacionVenceEl: { gt: ahora } },
    data: { passwordHash, activacionHash: null, activacionVenceEl: null, accesoDesde: ahora },
  })
  if (!count) return noSirve()
  res.json({ token: firmarToken(usuario), usuario: usuarioPublico(usuario) })
})

authRouter.get('/yo', requerirAuth(), (req, res) => res.json({ usuario: req.usuario }))
