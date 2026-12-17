import { REGLAS } from './config.js'
import { prisma } from './db.js'
import { estadoCuota } from './reglas/cuota.js'
import { diaDeBase } from './reglas/fechas.js'
import { decidirIngreso } from './reglas/ingreso.js'

const MS_REPETIDO = REGLAS.minutosEntreIngresos * 60_000

const fichaCorta = (socio) => ({ id: socio.id, numero: socio.numero, nombre: socio.usuario.nombre, plan: socio.plan.nombre })

// Decide si el socio entra y lo deja anotado. Es el único lugar donde se crean ingresos.
// Devuelve null si el socio no existe.
export function registrarIngreso({ socioId, medio, ahora = new Date() }) {
  return prisma.$transaction(async (tx) => {
    // Dos lecturas a la vez del mismo socio van de a una: no se puede entrar dos veces con el mismo QR
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(515152, ${socioId}::int)`
    const socio = await tx.socio.findUnique({ where: { id: socioId }, include: { plan: true, usuario: { select: { nombre: true } } } })
    if (!socio) return null

    const cuota = estadoCuota(diaDeBase(socio.venceEl), ahora)
    const ultimo = await tx.ingreso.findFirst({ where: { socioId, permitido: true }, orderBy: { fecha: 'desc' } })
    const { pasa, motivo } = decidirIngreso({ activo: socio.activo, cuota, ultimoIngreso: ultimo?.fecha, ahora })
    const respuesta = { pasa, motivo, socio: fichaCorta(socio), cuota, ingresoId: null, ultimoIngreso: ultimo?.fecha ?? null }
    // Dado de baja o recién entrado: se avisa, pero no es un ingreso nuevo
    if (motivo === 'BAJA' || motivo === 'REPETIDO') return respuesta

    // Si ya lo rechazamos hace un momento, se usa ese registro en vez de llenar la lista de repetidos
    const rechazado = pasa ? null : await tx.ingreso.findFirst({
      where: { socioId, permitido: false, fecha: { gt: new Date(ahora.getTime() - MS_REPETIDO) } },
      orderBy: { fecha: 'desc' },
    })
    const ingreso = rechazado ?? await tx.ingreso.create({ data: { socioId, medio, fecha: ahora, estadoCuota: cuota.estado, permitido: pasa } })
    return { ...respuesta, ingresoId: ingreso.id }
  })
}

// Recepción deja pasar a alguien con la cuota vencida. Queda anotado quién lo autorizó.
// Solo vale para un rechazo reciente. Devuelve false si no corresponde.
export async function autorizarIngreso({ ingresoId, usuarioId, ahora = new Date() }) {
  const { count } = await prisma.ingreso.updateMany({
    where: { id: ingresoId, permitido: false, socio: { activo: true }, fecha: { gt: new Date(ahora.getTime() - MS_REPETIDO) } },
    data: { permitido: true, autorizadoPorId: usuarioId, fecha: ahora },
  })
  return count === 1
}
