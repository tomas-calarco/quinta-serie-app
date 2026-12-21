import { REGLAS } from '../config.js'
import { prisma } from '../db.js'
import { guardarAvisos } from '../avisos/avisos.js'
import { avisoCancelada } from '../reglas/avisos.js'
import { cancelarHasta } from '../reglas/espera.js'
import { diaDeLaSemana, diaEnArgentina, momentoEnArgentina, sumarDias } from '../reglas/fechas.js'
import { avanzarLista, conClase, ErrorDeClase, ocupados } from './reservas.js'

// Crea las clases que falten de cada horario para las próximas dos semanas. Se puede repetir.
export async function generarClases(ahora = new Date(), tx = prisma) {
  const hoy = diaEnArgentina(ahora)
  const horarios = await tx.horario.findMany()
  const dias = Array.from({ length: REGLAS.diasDeClases }, (_, n) => sumarDias(hoy, n))
  const data = dias.flatMap((dia) => horarios
    .filter((h) => h.diaSemana === diaDeLaSemana(dia))
    .map((h) => ({ horarioId: h.id, actividadId: h.actividadId, profe: h.profe, cupo: h.cupo, inicio: momentoEnArgentina(dia, h.hora) }))
    .filter((c) => c.inicio > ahora))
  await tx.clase.createMany({ data, skipDuplicates: true })
}

// Con una vez por día alcanza
let ultimoDia = ''
export async function clasesAlDia() {
  const hoy = diaEnArgentina()
  if (ultimoDia === hoy) return
  await generarClases()
  ultimoDia = hoy
}

export const CON_ACTIVIDAD = { actividad: { select: { nombre: true } } }
export const CON_RESERVAS = { ...CON_ACTIVIDAD, reservas: { where: { estado: { in: ['CONFIRMADA', 'OFRECIDA', 'EN_ESPERA'] } }, orderBy: [{ anotadoEn: 'asc' }, { id: 'asc' }] } }

// Cómo ve una clase el socio
export function clasePublica(c, socioId) {
  const de = (estado) => c.reservas.filter((r) => r.estado === estado)
  const espera = de('EN_ESPERA')
  const mia = c.reservas.find((r) => r.socioId === socioId)
  return {
    id: c.id, dia: diaEnArgentina(c.inicio), inicio: c.inicio, actividad: c.actividad.nombre, profe: c.profe, cancelada: c.estado === 'CANCELADA',
    lugares: Math.max(0, c.cupo - de('CONFIRMADA').length - de('OFRECIDA').length), enEspera: espera.length,
    mia: mia?.estado ?? null,
    puesto: mia?.estado === 'EN_ESPERA' ? espera.indexOf(mia) + 1 : null,
    confirmarHasta: mia?.ofertaVenceEl ?? null,
    confirmarDia: mia?.ofertaVenceEl ? diaEnArgentina(mia.ofertaVenceEl) : null,
    sePuedeCancelar: new Date() <= cancelarHasta(c.inicio),
  }
}

// Los lugares que tiene guardados para confirmar
export async function ofertasDe(socioId, ahora = new Date()) {
  const clases = await prisma.clase.findMany({
    where: { estado: 'PROGRAMADA', inicio: { gt: ahora }, reservas: { some: { socioId, estado: 'OFRECIDA', ofertaVenceEl: { gt: ahora } } } }, orderBy: { inicio: 'asc' }, include: CON_RESERVAS,
  })
  return clases.map((c) => clasePublica(c, socioId))
}

// ---------- Panel ----------

export async function crearHorarios({ actividad, dias, hora, profe, cupo }) {
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(515156)`
    const { id: actividadId, nombre } = await tx.actividad.findFirst({ where: { nombre: { equals: actividad, mode: 'insensitive' } } }) ?? await tx.actividad.create({ data: { nombre: actividad } })
    if (await tx.horario.count({ where: { actividadId, hora, diaSemana: { in: dias } } })) throw new ErrorDeClase(`Ya hay ${nombre} a las ${hora} en alguno de esos días.`)
    await tx.horario.createMany({ data: dias.map((diaSemana) => ({ actividadId, diaSemana, hora, profe, cupo })) })
    await generarClases(new Date(), tx)
  })
}

// Esta clase o, con "siguientes", también las que vienen del mismo horario
async function cualesSon(claseId, siguientes, ahora) {
  const clase = await prisma.clase.findUnique({ where: { id: claseId } })
  if (!clase) throw new ErrorDeClase('No encontramos esa clase.')
  if (clase.inicio <= ahora) throw new ErrorDeClase('Esta clase ya empezó.')
  if (clase.estado !== 'PROGRAMADA') throw new ErrorDeClase('Esta clase está cancelada.')
  if (!siguientes || !clase.horarioId) return { ids: [claseId], horarioId: null }
  const clases = await prisma.clase.findMany({ where: { horarioId: clase.horarioId, inicio: { gte: clase.inicio }, estado: 'PROGRAMADA' }, orderBy: { id: 'asc' }, select: { id: true } })
  return { ids: clases.map((c) => c.id), horarioId: clase.horarioId }
}

export async function editarClase({ claseId, siguientes, profe, cupo, ahora = new Date() }) {
  const { ids, horarioId } = await cualesSon(claseId, siguientes, ahora)
  // Primero se revisan todas, para no cambiar unas sí y otras no
  for (const id of ids) {
    const hay = await ocupados(prisma, id)
    if (cupo < hay) throw new ErrorDeClase(`Ya hay ${hay} lugares ocupados${ids.length > 1 ? ' en una de esas clases' : ''}. El cupo no puede ser menor.`)
  }
  for (const id of ids) {
    await conClase(id, async (tx, clase) => {
      if (cupo < await ocupados(tx, id)) throw new ErrorDeClase('Alguien reservó recién y el cupo quedó corto. Revisalo de nuevo.')
      await tx.clase.update({ where: { id }, data: { profe, cupo } })
      await avanzarLista(tx, { ...clase, cupo }, ahora)
    })
  }
  if (horarioId) await prisma.horario.updateMany({ where: { id: horarioId }, data: { profe, cupo } })
}

// Las reservas quedan como estaban: los anotados y los que esperaban ven la clase cancelada y reciben un aviso
export async function cancelarClase({ claseId, siguientes, ahora = new Date() }) {
  const { ids, horarioId } = await cualesSon(claseId, siguientes, ahora)
  // Sin el horario no se crean más clases
  if (horarioId) await prisma.horario.deleteMany({ where: { id: horarioId } })
  for (const id of ids) {
    await conClase(id, async (tx, clase) => {
      if (clase.estado === 'CANCELADA') return
      await tx.clase.update({ where: { id }, data: { estado: 'CANCELADA' } })
      const reservas = await tx.reserva.findMany({ where: { claseId: id, estado: { in: ['CONFIRMADA', 'OFRECIDA', 'EN_ESPERA'] } }, select: { socioId: true } })
      await guardarAvisos(tx, reservas.map(({ socioId }) => ({ socioId, ...avisoCancelada(clase) })))
    })
  }
}
