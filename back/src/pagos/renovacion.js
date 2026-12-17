import { randomUUID } from 'node:crypto'
import { MODO_DEMO } from '../config.js'
import { prisma } from '../db.js'
import { estadoCuota } from '../reglas/cuota.js'
import { diaDeBase } from '../reglas/fechas.js'
import { cobrarRenovacion, conSocio, ErrorDePago } from './cuota.js'
import { buscarCobro, buscarCobros, buscarPago, buscarSuscripcion, cambiarSuscripcion, crearSuscripcion, ErrorMercadoPago, mpActivo } from './mercadopago.js'
import { CON_PLANES, proximoPago } from './planes.js'

// Renovación automática: una suscripción de Mercado Pago que cobra la cuota el día que vence.
// En la demo es simulada: se prende sin pasar por Mercado Pago y el cobro se prueba con un botón.

const SIN_CANCELAR = { not: 'CANCELADA' }
const vigente = (socioId) => prisma.suscripcion.findFirst({ where: { socioId, estado: SIN_CANCELAR } })
const cancelar = (id) => prisma.suscripcion.update({ where: { id }, data: { estado: 'CANCELADA' } })

export const renovacionDisponible = () => MODO_DEMO || mpActivo()

// Devuelve la dirección donde el socio autoriza el cobro, o null si es simulada (ya queda prendida).
export async function prenderRenovacion({ socioId, email }) {
  if (!renovacionDisponible()) throw new ErrorDePago('Por ahora la renovación automática no está disponible.')
  const { suscripcion, plan } = await conSocio(socioId, async (tx, socio) => {
    if (socio.suscripciones.length) throw new ErrorDePago('La renovación automática ya está prendida o esperando tu autorización.')
    if (estadoCuota(diaDeBase(socio.venceEl)).diasRestantes <= 0) throw new ErrorDePago('Primero pagá la cuota. Después la podés prender.')
    const { plan } = proximoPago(socio)
    const suscripcion = await tx.suscripcion.create({
      data: { socioId, planId: plan.id, monto: plan.precio, desde: socio.venceEl, referencia: randomUUID(), simulada: MODO_DEMO, estado: MODO_DEMO ? 'ACTIVA' : 'PENDIENTE' },
    })
    return { suscripcion, plan }
  })
  if (suscripcion.simulada) return null
  try {
    const { id, url } = await crearSuscripcion(suscripcion, { email, plan: plan.nombre })
    const { count } = await prisma.suscripcion.updateMany({ where: { id: suscripcion.id, estado: 'PENDIENTE' }, data: { mpId: id, mpUrl: url } })
    // La apagó mientras se armaba: que no quede viva en Mercado Pago
    if (!count) {
      await cambiarSuscripcion(id, { status: 'cancelled' })
      throw new ErrorDePago('La renovación automática quedó apagada.')
    }
    return url
  } catch (error) {
    await cancelar(suscripcion.id)
    if (error instanceof ErrorMercadoPago && error.estado === 400) {
      console.error(`No se pudo prender la renovación del socio ${socioId}: ${error.message}`)
      throw new ErrorDePago('Mercado Pago no aceptó ese email. Fijate que sea el de tu cuenta de Mercado Pago.')
    }
    throw error
  }
}

// No se cobra más. Los días ya pagos se conservan. Si Mercado Pago no responde, da error y sigue prendida.
export async function apagarRenovacion(socioId) {
  const suscripcion = await vigente(socioId)
  if (!suscripcion) return
  if (suscripcion.mpId) {
    const actual = await buscarSuscripcion(suscripcion.mpId)
    if (actual && actual.status !== 'cancelled') {
      await cambiarSuscripcion(suscripcion.mpId, { status: 'cancelled' })
    }
    // Por si justo se había cobrado
    if (actual) await registrarCobros(suscripcion)
  }
  await cancelar(suscripcion.id)
}

// Le pregunta a Mercado Pago cómo está la suscripción y anota los cobros nuevos. Se puede repetir.
export async function revisarSuscripcion(suscripcion) {
  if (!suscripcion.mpId || !mpActivo()) return
  const actual = await buscarSuscripcion(suscripcion.mpId)
  if (!actual) return
  if (actual.status === 'authorized' && suscripcion.estado === 'PENDIENTE') {
    await prisma.suscripcion.updateMany({ where: { id: suscripcion.id, estado: 'PENDIENTE' }, data: { estado: 'ACTIVA' } })
  }
  if (actual.status !== 'pending') await registrarCobros(suscripcion)
  // Pausada por cobros fallidos: se apaga del todo, para que no vuelva a cobrar sin que el socio lo sepa
  if (actual.status === 'paused') await cambiarSuscripcion(suscripcion.mpId, { status: 'cancelled' })
  if (actual.status === 'paused' || actual.status === 'cancelled') await cancelar(suscripcion.id)
  else if (suscripcion.estado !== 'CANCELADA') await ajustar(suscripcion.socioId)
}

async function registrarCobros(suscripcion) {
  for (const cobro of await buscarCobros(suscripcion.mpId)) await registrarCobro(suscripcion, cobro)
}

async function registrarCobro(suscripcion, cobro) {
  const idPago = String(cobro?.payment?.id ?? cobro?.payment_id ?? '')
  if (cobro?.status !== 'processed' || !idPago) return
  if (await prisma.pago.findUnique({ where: { mpPagoId: idPago }, select: { id: true } })) return
  // "processed" no quiere decir cobrado: se mira el pago
  const pago = await buscarPago(idPago)
  if (pago?.status !== 'approved' || pago.currency_id !== 'ARS') return
  await cobrarRenovacion({
    socioId: suscripcion.socioId, suscripcionId: suscripcion.id, medio: 'MERCADO_PAGO',
    mpPagoId: idPago, monto: Math.floor(Number(pago.transaction_amount)), ahora: new Date(pago.date_approved ?? Date.now()),
  })
}

// Aviso de un cobro: se busca de qué suscripción es
export async function revisarCobro(idCobro) {
  // Sin suscripciones reales (la demo), no se consulta nada: cualquiera puede mandar un aviso
  if (!await prisma.suscripcion.count({ where: { mpId: { not: null } } })) return
  const cobro = await buscarCobro(idCobro)
  const suscripcion = cobro?.preapproval_id && await prisma.suscripcion.findUnique({ where: { mpId: String(cobro.preapproval_id) } })
  if (suscripcion) await registrarCobro(suscripcion, cobro)
}

// Que el próximo cobro salga con el plan y el precio que corresponden
async function ajustar(socioId) {
  const suscripcion = await vigente(socioId)
  if (!suscripcion) return
  const socio = await prisma.socio.findUniqueOrThrow({ where: { id: socioId }, include: CON_PLANES })
  // Pagó de otra forma: Mercado Pago cobraría el mismo mes otra vez. La puede volver a prender.
  if (suscripcion.mpId && suscripcion.desde.getTime() !== socio.venceEl.getTime()) return apagarRenovacion(socioId)
  const { plan } = proximoPago(socio)
  if (suscripcion.planId === plan.id && suscripcion.monto === plan.precio) return
  if (suscripcion.mpId) await cambiarSuscripcion(suscripcion.mpId, { auto_recurring: { transaction_amount: plan.precio, currency_id: 'ARS' } })
  await prisma.suscripcion.update({ where: { id: suscripcion.id }, data: { planId: plan.id, monto: plan.precio } })
}

// Después de un pago o un cambio de plan. Si Mercado Pago falla no se pierde: se vuelve a intentar al revisar.
export async function ajustarRenovacion(socioId) {
  try {
    await ajustar(socioId)
  } catch (error) {
    console.error(`No se pudo actualizar la renovación del socio ${socioId}: ${error.message}`)
  }
}

// Cambió el precio de un plan
export async function ajustarTodas() {
  for (const { socioId } of await prisma.suscripcion.findMany({ where: { estado: SIN_CANCELAR }, select: { socioId: true } })) await ajustarRenovacion(socioId)
}

// Revisión desde la app: seguido mientras espera la autorización, una vez por minuto si ya está prendida
const ultimaRevision = new Map()
export async function revisarRenovacion(socioId) {
  const suscripcion = await vigente(socioId)
  if (!suscripcion?.mpId) return
  const ahora = Date.now()
  if (ahora - (ultimaRevision.get(suscripcion.id) ?? 0) < (suscripcion.estado === 'PENDIENTE' ? 5000 : 60_000)) return
  if (ultimaRevision.size > 5000) ultimaRevision.clear()
  ultimaRevision.set(suscripcion.id, ahora)
  try {
    await revisarSuscripcion(suscripcion)
  } catch (error) {
    console.error(`No se pudo revisar la renovación del socio ${socioId}: ${error.message}`)
  }
}
