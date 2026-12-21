import { REGLAS } from '../config.js'
import { prisma } from '../db.js'
import { estadoCuota } from '../reglas/cuota.js'
import { guardarAvisos } from '../avisos/avisos.js'
import { avisoLugar, avisoParaTodos } from '../reglas/avisos.js'
import { cancelarHasta, guardarHasta, motivoNoReserva } from '../reglas/espera.js'
import { diaDeBase, diaEnArgentina, diasEntre } from '../reglas/fechas.js'

// Todo lo que ocupa o libera un lugar pasa por acá.

// Error que se le muestra a la persona
export class ErrorDeClase extends Error {}

const CON_PLAN = { plan: true, planSiguiente: true }
const OCUPAN = { in: ['CONFIRMADA', 'OFRECIDA'] }

const MOTIVOS = {
  BAJA: 'Tu cuenta está dada de baja.',
  PLAN: 'Tu plan no incluye clases.',
  DEBE: 'Tu cuota está vencida. Pagala para volver a reservar.',
  PLAN_SIGUIENTE: 'Para esa fecha ya vas a tener otro plan, que no incluye clases.',
}

// Por qué este socio no puede anotarse en una clase de ese día, o null
export function motivo(socio, diaClase, ahora = new Date()) {
  const venceEl = diaDeBase(socio.venceEl)
  return motivoNoReserva({
    activo: socio.activo, plan: socio.plan, planSiguiente: socio.planSiguiente, cuota: estadoCuota(venceEl, ahora),
    cambiaEl: socio.planSiguienteDesde ? diaDeBase(socio.planSiguienteDesde) : venceEl,
  }, diaClase)
}

// Los cambios de una misma clase van de a uno: dos personas no se quedan con el mismo lugar
export const conClase = (claseId, tarea) => prisma.$transaction(async (tx) => {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(515155, ${claseId}::int)`
  const clase = await tx.clase.findUnique({ where: { id: claseId }, include: { actividad: { select: { nombre: true } } } })
  if (!clase) throw new ErrorDeClase('No encontramos esa clase.')
  return tarea(tx, clase)
}, { maxWait: 10_000, timeout: 15_000 })

export const ocupados = (tx, claseId) => tx.reserva.count({ where: { claseId, estado: OCUPAN } })

// Pone al día la lista de espera: vencen las ofertas sin respuesta y cada lugar libre se le guarda al que sigue.
// Si falta poco para la clase no se guarda: queda libre para el primero que lo tome. Se puede repetir.
export async function avanzarLista(tx, clase, ahora) {
  await tx.reserva.updateMany({ where: { claseId: clase.id, estado: 'OFRECIDA', ofertaVenceEl: { lte: ahora } }, data: { estado: 'VENCIDA', ofertaVenceEl: null } })
  if (clase.estado !== 'PROGRAMADA' || clase.inicio <= ahora) return
  const ofertaVenceEl = guardarHasta(ahora, clase.inicio)
  let libres = clase.cupo - await ocupados(tx, clase.id)
  if (libres <= 0) return
  const lista = await tx.reserva.findMany({ where: { claseId: clase.id, estado: 'EN_ESPERA' }, orderBy: [{ anotadoEn: 'asc' }, { id: 'asc' }], include: { socio: { include: CON_PLAN } } })
  // Quien no puede reservar ahora (por ejemplo, debe la cuota) conserva su puesto pero no recibe el lugar
  const pueden = lista.filter(({ socio }) => !motivo(socio, diaEnArgentina(clase.inicio), ahora))
  if (!ofertaVenceEl) {
    await guardarAvisos(tx, pueden.map(({ socioId }) => ({ socioId, ...avisoParaTodos(clase) })))
    return
  }
  for (const { id, socioId } of pueden) {
    if (libres === 0) break
    await tx.reserva.update({ where: { id }, data: { estado: 'OFRECIDA', ofertaVenceEl } })
    await guardarAvisos(tx, [{ socioId, ...avisoLugar(clase, id, ofertaVenceEl) }])
    libres--
  }
}

// Avanza las listas con ofertas vencidas. Se llama cada vez que alguien mira las clases.
export async function avanzarVencidas(ahora = new Date()) {
  const clases = await prisma.reserva.findMany({
    where: { estado: 'OFRECIDA', ofertaVenceEl: { lte: ahora }, clase: { inicio: { gt: ahora } } }, distinct: ['claseId'], select: { claseId: true },
  })
  for (const { claseId } of clases) await conClase(claseId, (tx, clase) => avanzarLista(tx, clase, ahora))
}

function exigirAbierta(clase, ahora) {
  if (clase.estado !== 'PROGRAMADA') throw new ErrorDeClase('Esta clase se canceló.')
  if (clase.inicio <= ahora) throw new ErrorDeClase('Esta clase ya empezó.')
}

// Reserva un lugar, confirma el ofrecido o, con "espera", anota en la lista.
// Si la situación cambió desde que miró la pantalla, avisa en vez de hacer otra cosa.
export function reservar({ claseId, socioId, espera = false }) {
  return conClase(claseId, async (tx, clase) => {
    const ahora = new Date()
    exigirAbierta(clase, ahora)
    if (diasEntre(diaEnArgentina(ahora), diaEnArgentina(clase.inicio)) >= REGLAS.diasAgenda) throw new ErrorDeClase('Todavía no se puede reservar esa clase.')
    const socio = await tx.socio.findUniqueOrThrow({ where: { id: socioId }, include: CON_PLAN })
    const no = motivo(socio, diaEnArgentina(clase.inicio), ahora)
    if (no) throw new ErrorDeClase(MOTIVOS[no])
    await avanzarLista(tx, clase, ahora)

    const clave = { claseId_socioId: { claseId, socioId } }
    const mia = await tx.reserva.findUnique({ where: clave })
    if (mia?.estado === 'CONFIRMADA' || (espera && mia?.estado === 'EN_ESPERA')) return
    const hayLugar = mia?.estado === 'OFRECIDA' || await ocupados(tx, claseId) < clase.cupo
    if (espera && hayLugar) throw new ErrorDeClase('Se liberó un lugar recién. Ya podés reservarlo.')
    if (!espera && !hayLugar) throw new ErrorDeClase(mia?.estado === 'VENCIDA' ? 'Se pasó el tiempo para confirmar y el lugar ya es de otra persona.' : 'El lugar se ocupó recién. Podés quedar en la lista de espera.')
    const datos = { estado: espera ? 'EN_ESPERA' : 'CONFIRMADA', ofertaVenceEl: null, anotadoEn: ahora }
    await tx.reserva.upsert({ where: clave, create: { claseId, socioId, ...datos }, update: datos })
  })
}

// Cancela la reserva, sale de la lista de espera o deja pasar el lugar ofrecido
export function cancelarReserva({ claseId, socioId }) {
  return conClase(claseId, async (tx, clase) => {
    const ahora = new Date()
    exigirAbierta(clase, ahora)
    const mia = await tx.reserva.findUnique({ where: { claseId_socioId: { claseId, socioId } } })
    if (!mia || !['CONFIRMADA', 'EN_ESPERA', 'OFRECIDA'].includes(mia.estado)) return
    if (mia.estado === 'CONFIRMADA' && ahora > cancelarHasta(clase.inicio)) throw new ErrorDeClase('Falta muy poco para la clase: ya no se puede cancelar desde la app. Avisá en recepción.')
    await tx.reserva.update({ where: { id: mia.id }, data: { estado: 'CANCELADA', ofertaVenceEl: null } })
    await avanzarLista(tx, clase, ahora)
  })
}

// Al dar de baja a un socio, sus lugares quedan para otros
export async function soltarReservas(socioId, ahora = new Date()) {
  const reservas = await prisma.reserva.findMany({ where: { socioId, estado: { in: ['CONFIRMADA', 'EN_ESPERA', 'OFRECIDA'] }, clase: { inicio: { gt: ahora } } }, select: { id: true, claseId: true } })
  for (const { id, claseId } of reservas) {
    await conClase(claseId, async (tx, clase) => {
      await tx.reserva.update({ where: { id }, data: { estado: 'CANCELADA', ofertaVenceEl: null } })
      await avanzarLista(tx, clase, ahora)
    })
  }
}

// Solo en la demo: muestra cómo avanza la lista sin esperar. Si hay una oferta sin responder, hace de cuenta que
// pasó el tiempo; si no, uno de los socios de ejemplo cancela. Devuelve qué pasó.
export function simularEspera({ claseId, socioId }) {
  return conClase(claseId, async (tx, clase) => {
    const ahora = new Date()
    exigirAbierta(clase, ahora)
    await avanzarLista(tx, clase, ahora)
    const mia = await tx.reserva.findUnique({ where: { claseId_socioId: { claseId, socioId } } })
    if (mia?.estado !== 'EN_ESPERA' && mia?.estado !== 'OFRECIDA') throw new ErrorDeClase('Primero anotate en la lista de espera.')
    const oferta = await tx.reserva.findFirst({ where: { claseId, estado: 'OFRECIDA' }, orderBy: { anotadoEn: 'asc' } })
    if (oferta) {
      await tx.reserva.update({ where: { id: oferta.id }, data: { estado: 'VENCIDA', ofertaVenceEl: null } })
    } else {
      const ejemplo = await tx.reserva.findFirst({ where: { claseId, estado: 'CONFIRMADA', socio: { usuario: { email: { endsWith: '@relleno.quinta-serie.test' } } } }, orderBy: { id: 'desc' } })
      if (!ejemplo) throw new ErrorDeClase('No queda nadie de ejemplo para liberar un lugar. Probá con otra clase.')
      await tx.reserva.update({ where: { id: ejemplo.id }, data: { estado: 'CANCELADA' } })
    }
    await avanzarLista(tx, clase, ahora)
    const despues = await tx.reserva.findUniqueOrThrow({ where: { id: mia.id } })
    const libre = await ocupados(tx, claseId) < clase.cupo
    return {
      antes: !oferta ? 'SE_LIBERO' : oferta.id === mia.id ? 'SE_TE_PASO' : 'NO_CONFIRMO',
      ahora: despues.estado === 'OFRECIDA' ? 'TE_TOCA' : libre ? 'PARA_TODOS' : 'LE_TOCA_A_OTRO',
    }
  })
}
