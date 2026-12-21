import { randomBytes } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { prisma } from '../db.js'
import { avisoDeCuota } from '../reglas/avisos.js'
import { estadoCuota } from '../reglas/cuota.js'
import { diaDeLaSemana, diaEnArgentina, diaParaBase, momentoEnArgentina, sumarDias, sumarMeses } from '../reglas/fechas.js'
import { REGLAS } from '../config.js'
import { ANOTADOS, HORARIOS, NOVEDADES, PASSWORD_DEMO, PLANES, RECEPCION, SOCIOS_DEMO, SOCIOS_DE_RELLENO } from './datos.js'

const MINUTO = 60 * 1000

// Deja la demo como nueva: borra lo que hicieron los visitantes y vuelve a cargar el ejemplo.
// - Todo en una transacción: si algo falla, queda como estaba.
// - Las cuentas demo conservan su id, así quien tenía la sesión abierta no la pierde.
export async function reiniciarDemo(ahora = new Date()) {
  const hoy = diaEnArgentina(ahora)
  const hashDemo = await bcrypt.hash(PASSWORD_DEMO, 10)
  // Los socios de relleno no pueden entrar: su contraseña es al azar y no se guarda en ningún lado
  const hashRelleno = await bcrypt.hash(randomBytes(32).toString('hex'), 10)
  const fichas = [
    ...SOCIOS_DEMO.map((s) => ({ ...s, passwordHash: hashDemo })),
    ...SOCIOS_DE_RELLENO.map((s) => ({ ...s, passwordHash: hashRelleno })),
  ]

  return prisma.$transaction(
    async (tx) => {
      // Dos reinicios a la vez no se pisan: el segundo espera
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(515151)`

      await tx.actividad.deleteMany() // también borra horarios, clases y reservas
      // También borra ingresos, pagos y avisos. Se crean de nuevo: así no choca el número con uno que haya cargado un visitante.
      await tx.socio.deleteMany()
      await tx.dispositivo.deleteMany()
      await tx.usuario.deleteMany({ where: { email: { notIn: [RECEPCION.email, ...fichas.map((f) => f.email)] } } })
      await tx.novedad.deleteMany()
      await tx.plan.deleteMany()

      const planes = {}
      for (const p of PLANES) planes[p.nombre] = await tx.plan.create({ data: p })

      const guardarUsuario = (email, datos) => tx.usuario.upsert({ where: { email }, create: { email, ...datos }, update: datos })
      const recepcion = await guardarUsuario(RECEPCION.email, { nombre: RECEPCION.nombre, rol: 'RECEPCION', passwordHash: hashDemo })

      const socios = []
      const pagos = []
      const ingresos = []
      for (const f of fichas) {
        const usuario = await guardarUsuario(f.email, { nombre: f.nombre, rol: 'SOCIO', passwordHash: f.passwordHash, activacionHash: null, activacionVenceEl: null })
        const venceEl = sumarDias(hoy, f.venceEn)
        const plan = planes[f.plan]
        const socio = await tx.socio.create({
          data: { numero: f.numero, usuarioId: usuario.id, planId: plan.id, venceEl: diaParaBase(venceEl) },
        })
        socios.push(socio)

        // Los dos últimos meses, pagados en recepción
        for (const meses of [2, 1]) {
          const desde = sumarMeses(venceEl, -meses)
          pagos.push({
            socioId: socio.id, monto: plan.precio, planNombre: plan.nombre, estado: 'APROBADO',
            medio: f.numero % 2 ? 'TRANSFERENCIA' : 'EFECTIVO', cargadoPorId: recepcion.id,
            desde: diaParaBase(desde), hasta: diaParaBase(sumarMeses(venceEl, 1 - meses)),
            creadoEn: momentoEnArgentina(desde, '18:30'),
          })
        }

        // Ingresos de los últimos 45 días (sin contar hoy), mientras la cuota lo permitía
        for (let n = 45; n >= 1; n--) {
          const dia = sumarDias(hoy, -n)
          if (!f.entrena.includes(diaDeLaSemana(dia))) continue
          const fecha = new Date(momentoEnArgentina(dia, '18:00').getTime() + (f.numero % 50) * MINUTO)
          // Los meses anteriores están pagados: solo importa el último vencimiento
          const { estado } = estadoCuota(venceEl, fecha)
          if (estado !== 'DEBE') ingresos.push({ socioId: socio.id, fecha, estadoCuota: estado, permitido: true, medio: 'QR' })
        }
      }
      await tx.pago.createMany({ data: pagos })
      await tx.ingreso.createMany({ data: ingresos })

      const actividades = {}
      for (const nombre of new Set(HORARIOS.map((h) => h.actividad))) actividades[nombre] = await tx.actividad.create({ data: { nombre } })
      const horarios = await tx.horario.createManyAndReturn({
        data: HORARIOS.flatMap(({ dias, actividad, ...h }) => dias.map((diaSemana) => ({ ...h, diaSemana, actividadId: actividades[actividad].id }))),
      })
      const dias = Array.from({ length: REGLAS.diasDeClases }, (_, n) => sumarDias(hoy, n))
      const clases = await tx.clase.createManyAndReturn({
        data: dias.flatMap((dia) =>
          horarios
            .filter((h) => h.diaSemana === diaDeLaSemana(dia))
            .map((h) => ({ horarioId: h.id, actividadId: h.actividadId, profe: h.profe, cupo: h.cupo, inicio: momentoEnArgentina(dia, h.hora) })),
        ),
      })

      // Reservas: los de relleno en todas las clases, y Lucía en el próximo Funcional
      const relleno = socios.slice(SOCIOS_DEMO.length)
      const nombreDe = Object.fromEntries(Object.values(actividades).map((a) => [a.id, a.nombre]))
      const reservas = clases.flatMap((c) =>
        relleno.slice(0, ANOTADOS[nombreDe[c.actividadId]]).map((s, i) => ({
          claseId: c.id, socioId: s.id, estado: i < c.cupo ? 'CONFIRMADA' : 'EN_ESPERA', anotadoEn: new Date(ahora.getTime() - (60 - i) * MINUTO),
        })),
      )
      const proxima = clases
        .filter((c) => nombreDe[c.actividadId] === 'Funcional' && c.inicio > ahora)
        .sort((a, b) => a.inicio - b.inicio)[0]
      if (proxima) reservas.push({ claseId: proxima.id, socioId: socios[0].id, estado: 'CONFIRMADA', anotadoEn: ahora })
      await tx.reserva.createMany({ data: reservas })

      // Avisos que ya salieron: las novedades para todos y los de cuota de los últimos días
      const avisos = []
      const avisar = (socioId, dia, hora, aviso, leido) => {
        const creadoEn = momentoEnArgentina(dia, hora)
        if (creadoEn <= ahora) avisos.push({ socioId, ...aviso, creadoEn, enviadoEn: creadoEn, leidoEn: leido ? creadoEn : null })
      }
      for (const { hace, ...n } of NOVEDADES) {
        const dia = sumarDias(hoy, -hace)
        const { id } = await tx.novedad.create({ data: { ...n, creadoEn: momentoEnArgentina(dia, '11:00') } })
        // La más nueva la leyó la mitad. Las cuentas demo la ven sin leer.
        socios.forEach((s, i) => avisar(s.id, dia, '11:00', { tipo: 'NOVEDAD', clave: `novedad:${id}`, novedadId: id, ...n }, hace > 7 || (i >= SOCIOS_DEMO.length && i % 2 === 0)))
      }
      for (const s of socios) {
        for (let n = 10; n >= 0; n--) {
          const dia = sumarDias(hoy, -n)
          const aviso = avisoDeCuota({ venceEl: s.venceEl.toISOString().slice(0, 10), seRenueva: false }, dia)
          if (aviso) avisar(s.id, dia, REGLAS.horaAvisoCuota, aviso, n > 3)
        }
      }
      // De más viejo a más nuevo, para que el número siga el orden de la bandeja
      await tx.aviso.createMany({ data: avisos.sort((a, b) => a.creadoEn - b.creadoEn) })

      return { socios: socios.length, clases: clases.length, reservas: reservas.length }
    },
    { timeout: 45000, maxWait: 10000 },
  )
}
