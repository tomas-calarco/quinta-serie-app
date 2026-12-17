import { randomUUID } from 'node:crypto'
import { REGLAS } from '../config.js'
import { prisma } from '../db.js'
import { estadoCuota } from '../reglas/cuota.js'
import { diaDeBase, diaEnArgentina, diaParaBase } from '../reglas/fechas.js'
import { periodoDePago } from '../reglas/periodo.js'
import { CON_PLANES, diferencia, ponerPlanesAlDia, proximoPago, seCobraSola } from './planes.js'
import { buscarOrden, crearOrden, estaPagada, mpActivo } from './mercadopago.js'

// Todo lo que mueve el vencimiento de un socio pasa por acá.

// Error que se le muestra a la persona
export class ErrorDePago extends Error {}

// Los cambios de cuota de un mismo socio van de a uno: dos pagos a la vez no se pisan
export const conSocio = async (socioId, tarea) => {
  await ponerPlanesAlDia()
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(515154, ${socioId}::int)`
    const socio = await tx.socio.findUnique({ where: { id: socioId }, include: CON_PLANES })
    if (!socio) throw new ErrorDePago('No encontramos a ese socio.')
    return tarea(tx, socio)
  })
}

// Qué se cobra: la cuota del mes o, con planId, la diferencia para pasar ya a un plan más caro.
// El monto sale siempre de los planes guardados, nunca del navegador.
async function calcularCobro(tx, socio, planId, ahora) {
  if (planId === undefined) {
    const { puede, plan } = proximoPago(socio, ahora)
    if (seCobraSola(socio, ahora)) throw new ErrorDePago('La renovación automática está prendida: la cuota se cobra sola el día que vence.')
    if (!puede) throw new ErrorDePago('Ya está pago el mes que viene.')
    return { tipo: 'CUOTA', planId: plan.id, planNombre: plan.nombre, monto: plan.precio }
  }
  const plan = await planParaCambiar(tx, socio, planId)
  const monto = diferencia(socio, plan, ahora)
  if (monto === null) throw new ErrorDePago('Ese cambio no tiene diferencia para pagar. Revisá el plan elegido.')
  return { tipo: 'DIFERENCIA', planId: plan.id, planNombre: plan.nombre, monto }
}

async function planParaCambiar(tx, socio, planId) {
  if (socio.planSiguienteDesde) throw new ErrorDePago(`El cambio a ${socio.planSiguiente.nombre} ya está pago. Cuando empiece se puede volver a cambiar.`)
  const plan = await tx.plan.findUnique({ where: { id: planId } })
  if (!plan) throw new ErrorDePago('Ese plan no existe.')
  return plan
}

// Aplica un pago al socio: mueve el vencimiento y el plan. Devuelve lo que se guarda en el pago.
// "venciaEl" es el vencimiento con el que se calculó una diferencia: un link de Mercado Pago se puede pagar después de otro pago.
async function aplicar(tx, socio, { tipo, planId, venciaEl = socio.venceEl }, ahora) {
  const venceEl = diaDeBase(socio.venceEl)
  const antes = { venciaEl: socio.venceEl, planAnteriorId: socio.planId }
  if (tipo === 'DIFERENCIA') {
    const hoy = diaEnArgentina(ahora)
    if (socio.planId === planId || diaDeBase(venciaEl) < hoy) {
      console.error(`Socio ${socio.id}: pagó una diferencia que ya no hacía falta. Hay que devolverla.`)
    } else if (socio.planSiguienteDesde) {
      await tx.socio.update({ where: { id: socio.id }, data: { planId } })
    } else {
      // Cubre solo los días que se cobraron. Si después ya pagó otro mes, ese sigue con el plan que pagó.
      const otroMes = socio.venceEl > venciaEl
      await tx.socio.update({ where: { id: socio.id }, data: { planId, planSiguienteId: otroMes ? socio.planId : null, planSiguienteDesde: otroMes ? venciaEl : null } })
    }
    return { ...antes, estado: 'APROBADO', desde: diaParaBase(hoy), hasta: venciaEl }
  }
  const { desde, hasta } = periodoDePago(venceEl, ahora)
  const pagado = { ...antes, estado: 'APROBADO', desde: diaParaBase(desde), hasta: diaParaBase(hasta) }
  // Ya tiene un cambio de plan pago y pagó un link viejo: se suma el mes con el plan de ese link.
  // Si era el plan actual, el cambio empieza un mes después.
  if (socio.planSiguienteDesde) {
    const otroMes = planId === socio.planId && periodoDePago(diaDeBase(socio.planSiguienteDesde), ahora).hasta
    await tx.socio.update({ where: { id: socio.id }, data: { venceEl: diaParaBase(hasta), planSiguienteDesde: otroMes ? diaParaBase(otroMes) : undefined } })
    return pagado
  }
  // Si todavía le quedan días pagos con el plan anterior, los termina y después cambia
  const espera = planId !== socio.planId && estadoCuota(venceEl, ahora).diasRestantes > 0
  await tx.socio.update({
    where: { id: socio.id },
    data: {
      venceEl: diaParaBase(hasta),
      planId: espera ? socio.planId : planId,
      planSiguienteId: espera ? planId : null,
      planSiguienteDesde: espera ? socio.venceEl : null,
    },
  })
  return pagado
}

const marcarUltimo = (tx, socioId, ultimoPagoId) => tx.socio.update({ where: { id: socioId }, data: { ultimoPagoId } })

// Pago que se aprueba en el momento: en recepción, o simulado en la demo.
// "venceEl" y "monto" son los que había en pantalla: si ya cambiaron (doble clic, otra persona, otro plan), no se cobra.
// El monto que se guarda es siempre el que calcula el servidor.
export function cobrarAhora({ socioId, planId, medio, venceEl, monto, usuarioId, ahora = new Date() }) {
  return conSocio(socioId, async (tx, socio) => {
    if (!socio.activo) throw new ErrorDePago('El socio está dado de baja. Reactivalo primero.')
    if (diaDeBase(socio.venceEl) !== venceEl) throw new ErrorDePago('La cuota cambió recién. Revisala antes de pagar.')
    const cobro = await calcularCobro(tx, socio, planId, ahora)
    if (monto !== cobro.monto) throw new ErrorDePago('El monto cambió recién. Revisalo antes de pagar.')
    const aplicado = await aplicar(tx, socio, cobro, ahora)
    const pago = await tx.pago.create({ data: { ...cobro, ...aplicado, socioId, medio, cargadoPorId: usuarioId, creadoEn: ahora } })
    await marcarUltimo(tx, socioId, pago.id)
    return pago
  })
}

// Cobro de la renovación automática, ya confirmado con Mercado Pago. Cada cobro se aplica una sola vez.
// "ahora" es el momento en que se cobró, aunque se anote más tarde.
export function cobrarRenovacion({ socioId, suscripcionId, medio, mpPagoId, monto, ahora }) {
  return conSocio(socioId, async (tx, socio) => {
    if (await tx.pago.findUnique({ where: { mpPagoId }, select: { id: true } })) return
    const suscripcion = await tx.suscripcion.findUniqueOrThrow({ where: { id: suscripcionId } })
    const planes = await tx.plan.findMany()
    // El monto lo fijamos nosotros al acordar el cobro. Si cambió justo antes y salió con el anterior, vale el plan de ese precio.
    const acordado = planes.find((p) => p.id === suscripcion.planId) ?? socio.plan
    const plan = monto === suscripcion.monto ? acordado : planes.find((p) => p.precio === monto) ?? acordado
    const aplicado = await aplicar(tx, socio, { tipo: 'CUOTA', planId: plan.id }, ahora)
    const pago = await tx.pago.create({ data: { ...aplicado, tipo: 'CUOTA', planId: plan.id, planNombre: plan.nombre, monto, socioId, medio, mpPagoId, automatico: true, creadoEn: ahora } })
    await marcarUltimo(tx, socioId, pago.id)
    // Había elegido otro plan y el cobro salió con el actual: el cambio sigue guardado para el próximo
    const { planSiguienteId, planSiguienteDesde } = socio
    if (planSiguienteId && !planSiguienteDesde && plan.id === socio.planId) await tx.socio.update({ where: { id: socioId }, data: { planSiguienteId } })
    await tx.suscripcion.update({ where: { id: suscripcionId }, data: { desde: aplicado.hasta } })
  })
}

// Solo en la demo: hace de cuenta que hoy es el día del vencimiento y cobra la renovación.
export function simularRenovacion({ socioId, venceEl, ahora = new Date() }) {
  return conSocio(socioId, async (tx, socio) => {
    const [suscripcion] = socio.suscripciones
    if (!suscripcion?.simulada) throw new ErrorDePago('Primero prendé la renovación automática.')
    if (diaDeBase(socio.venceEl) !== venceEl) throw new ErrorDePago('La cuota cambió recién. Revisala antes de seguir.')
    const { plan } = proximoPago(socio, ahora)
    // Si había un cambio de plan ya pago, ese día ya empezó
    const eseDia = { ...socio, venceEl: diaParaBase(diaEnArgentina(ahora)), planId: socio.planSiguienteDesde ? plan.id : socio.planId, planSiguienteDesde: null }
    const aplicado = await aplicar(tx, eseDia, { tipo: 'CUOTA', planId: plan.id }, ahora)
    const pago = await tx.pago.create({
      data: {
        ...aplicado, venciaEl: socio.venceEl, planAnteriorId: socio.planId,
        tipo: 'CUOTA', planId: plan.id, planNombre: plan.nombre, monto: plan.precio, socioId, medio: 'DEMO', automatico: true, creadoEn: ahora,
      },
    })
    // Con un cambio ya pago en el medio no se ofrece anularlo: no habría cómo volver a ese punto
    await marcarUltimo(tx, socioId, socio.planSiguienteDesde ? null : pago.id)
  })
}

// Elige el plan del próximo pago, más caro o más barato. Hasta el vencimiento sigue con el actual.
// Elegir el que ya tiene cancela el cambio.
export function elegirPlan(socioId, planId) {
  return conSocio(socioId, async (tx, socio) => {
    await planParaCambiar(tx, socio, planId)
    await tx.socio.update({ where: { id: socioId }, data: { planSiguienteId: planId === socio.planId ? null : planId } })
  })
}

// Se puede deshacer solo el último pago, y no los de Mercado Pago (esa plata se devuelve desde Mercado Pago)
export const sePuedeAnular = (pago, socio) => pago.estado === 'APROBADO' && pago.medio !== 'MERCADO_PAGO' && pago.id === socio.ultimoPagoId

export async function anularPago(pagoId) {
  const pago = await prisma.pago.findUnique({ where: { id: pagoId } })
  if (!pago) throw new ErrorDePago('No encontramos ese pago.')
  return conSocio(pago.socioId, async (tx, socio) => {
    const actual = await tx.pago.findUnique({ where: { id: pagoId } })
    if (!actual || !sePuedeAnular(actual, socio)) throw new ErrorDePago('Este pago ya no se puede anular.')
    // Vuelven el vencimiento y el plan. Si la cuota era con otro plan, ese sigue elegido para el próximo pago.
    const eligio = actual.tipo === 'CUOTA' && actual.planId !== actual.planAnteriorId
    await tx.socio.update({
      where: { id: socio.id },
      data: { venceEl: actual.venciaEl, planId: actual.planAnteriorId, planSiguienteId: eligio ? actual.planId : null, planSiguienteDesde: null, ultimoPagoId: null },
    })
    return tx.pago.update({ where: { id: pagoId }, data: { estado: 'ANULADO' } })
  })
}

// Link de Mercado Pago. Si ya había uno sin usar para lo mismo, devuelve ese.
export async function linkDePago({ socioId, planId, ahora = new Date() }) {
  const pago = await conSocio(socioId, async (tx, socio) => {
    const cobro = await calcularCobro(tx, socio, planId, ahora)
    // Le tienen que quedar unos minutos, para que no venza mientras carga la tarjeta
    const margen = new Date(ahora.getTime() + 5 * 60_000)
    const abierto = await tx.pago.findFirst({
      where: { socioId, estado: 'PENDIENTE', ...cobro, mpVenceEl: { gt: margen }, id: { gt: socio.ultimoPagoId ?? 0 } },
      orderBy: { id: 'desc' },
    })
    return abierto ?? tx.pago.create({
      data: {
        ...cobro, socioId, medio: 'MERCADO_PAGO', estado: 'PENDIENTE', venciaEl: socio.venceEl, creadoEn: ahora,
        mpReferencia: randomUUID(), mpVenceEl: new Date(ahora.getTime() + REGLAS.minutosLinkPago * 60_000),
      },
    })
  })
  if (pago.mpUrl) return pago.mpUrl
  try {
    const orden = await crearOrden(pago)
    await prisma.pago.update({ where: { id: pago.id }, data: { mpOrdenId: orden.id, mpUrl: orden.url } })
    return orden.url
  } catch (error) {
    // Dos toques a la vez: Mercado Pago atiende uno y rechaza el otro. Se espera el link del primero.
    for (let i = 0; i < 6; i++) {
      await new Promise((listo) => setTimeout(listo, 500))
      const { mpUrl } = await prisma.pago.findUniqueOrThrow({ where: { id: pago.id }, select: { mpUrl: true } })
      if (mpUrl) return mpUrl
    }
    throw error
  }
}

// Aplica una orden consultada a Mercado Pago (nunca lo que manda el navegador). Se puede repetir: el mes se suma una sola vez.
export async function registrarOrden(orden) {
  if (typeof orden?.id !== 'string') return
  const pago = await prisma.pago.findUnique({ where: { mpOrdenId: orden.id } })
  if (!pago || pago.estado === 'APROBADO') return

  if (!estaPagada(orden)) {
    if (orden.status === 'canceled' || orden.status === 'expired') {
      await prisma.pago.updateMany({ where: { id: pago.id, estado: 'PENDIENTE' }, data: { estado: 'RECHAZADO' } })
    }
    return
  }
  // En pesos, por el monto que calculó el servidor, y lo pagado tiene que cubrirlo
  if (orden.currency !== 'ARS' || Math.round(Number(orden.total_amount)) !== pago.monto || !(Number(orden.total_paid_amount) >= pago.monto)) {
    console.error(`Orden ${orden.id} (pago ${pago.id}): el monto pagado no coincide. No se aprueba.`)
    return
  }
  const cobro = orden.transactions?.payments?.find((p) => p.status === 'processed') ?? orden.transactions?.payments?.[0]
  await conSocio(pago.socioId, async (tx, socio) => {
    // Se vuelve a mirar con el socio reservado: el aviso y la app pueden llegar juntos
    const actual = await tx.pago.findUnique({ where: { id: pago.id }, select: { estado: true } })
    if (!actual || actual.estado === 'APROBADO') return
    const aplicado = await aplicar(tx, socio, { tipo: pago.tipo, planId: pago.planId ?? socio.planId, venciaEl: pago.venciaEl ?? undefined }, new Date())
    await tx.pago.update({ where: { id: pago.id }, data: { ...aplicado, mpPagoId: String(cobro?.id ?? orden.id) } })
    await marcarUltimo(tx, socio.id, pago.id)
  })
}

// Pregunta a Mercado Pago por los pagos que el socio dejó abiertos. Como mucho una vez cada 5 segundos por pago.
const ultimaConsulta = new Map()
export async function revisarPendientes(socioId) {
  if (!mpActivo()) return
  const pendientes = await prisma.pago.findMany({ where: { socioId, estado: 'PENDIENTE', mpOrdenId: { not: null } }, orderBy: { id: 'desc' }, take: 5 })
  for (const pago of pendientes) {
    const ahora = Date.now()
    if (ahora - (ultimaConsulta.get(pago.id) ?? 0) < 5000) continue
    if (ultimaConsulta.size > 5000) ultimaConsulta.clear()
    ultimaConsulta.set(pago.id, ahora)
    try {
      const orden = await buscarOrden(pago.mpOrdenId)
      if (orden) await registrarOrden(orden)
      // Si el link venció y no se pagó, deja de esperarse. Si se pagara igual, registrarOrden lo aprueba.
      if (!estaPagada(orden) && pago.mpVenceEl < new Date()) {
        await prisma.pago.updateMany({ where: { id: pago.id, estado: 'PENDIENTE' }, data: { estado: 'RECHAZADO' } })
      }
    } catch (error) {
      console.error(`No se pudo revisar el pago ${pago.id}: ${error.message}`)
    }
  }
}
