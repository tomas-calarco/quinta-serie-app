import { REGLAS } from '../config.js'
import { diaDeLaSemana, diaEnArgentina, momentoEnArgentina, sumarDias } from './fechas.js'

// Cuándo se avisa y qué dice cada aviso. La "clave" evita repetir el mismo aviso a la misma persona.

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const MINUTO = 60 * 1000

// El texto queda guardado en la bandeja: por eso dice el día y no "hoy" ni "mañana"
const elDia = (dia) => `${DIAS[diaDeLaSemana(dia)]} ${Number(dia.slice(8))}`
const fecha = (dia) => `${Number(dia.slice(8))} de ${MESES[Number(dia.slice(5, 7)) - 1]}`
const laHora = (momento) => new Date(momento.getTime() - 180 * MINUTO).toISOString().slice(11, 16)
const cuando = (momento) => `el ${elDia(diaEnArgentina(momento))} a las ${laHora(momento)}`

// Qué aviso de cuota toca hoy, o null: unos días antes, el día que vence y el último día de gracia.
// "seRenueva": tiene la renovación automática prendida.
export function avisoDeCuota({ venceEl, seRenueva }, hoy) {
  const graciaHasta = sumarDias(venceEl, REGLAS.diasGracia)
  if (hoy === sumarDias(venceEl, -REGLAS.diasAvisoCuota)) {
    return seRenueva
      ? { tipo: 'CUOTA', clave: `cuota-antes:${venceEl}`, titulo: `Tu cuota se renueva el ${fecha(venceEl)}`, texto: 'Se cobra sola: no tenés que hacer nada.' }
      : { tipo: 'CUOTA', clave: `cuota-antes:${venceEl}`, titulo: `Tu cuota vence el ${fecha(venceEl)}`, texto: 'Ya podés pagarla desde la app o en recepción.' }
  }
  if (hoy === venceEl && !seRenueva) {
    return { tipo: 'CUOTA', clave: `cuota-vence:${venceEl}`, titulo: `Tu cuota vence hoy, ${fecha(venceEl)}`, texto: `Si no llegás a pagarla, podés entrar hasta el ${fecha(graciaHasta)}.` }
  }
  if (hoy === graciaHasta) {
    return { tipo: 'CUOTA', clave: `cuota-gracia:${venceEl}`, titulo: `Podés entrar hasta hoy, ${fecha(graciaHasta)}`, texto: `Tu cuota venció el ${fecha(venceEl)}. Pagala para seguir entrando y reservando clases.` }
  }
  return null
}

// Cuándo se recuerda una clase: un rato antes de que cierre la cancelación.
// Si eso cae de madrugada, se avisa la noche anterior.
export function momentoRecordatorio(inicio) {
  const momento = new Date(inicio.getTime() - REGLAS.minutosRecordatorio * MINUTO)
  const dia = diaEnArgentina(momento)
  return momento < momentoEnArgentina(dia, REGLAS.pausaHasta) ? momentoEnArgentina(sumarDias(dia, -1), REGLAS.horaRecordatorioNoche) : momento
}

export const avisoRecordatorio = (clase, cancelarHasta) => ({
  tipo: 'CLASE', clave: `recordatorio:${clase.id}`, titulo: `Tenés ${clase.actividad.nombre} ${cuando(clase.inicio)}`,
  texto: `Si no venís, cancelá antes de las ${laHora(cancelarHasta)} así otra persona usa tu lugar.`,
})

export function avisoLugar(clase, reservaId, hasta) {
  const dia = diaEnArgentina(hasta)
  return {
    tipo: 'CLASE', clave: `lugar:${reservaId}:${hasta.toISOString()}`, titulo: `Se liberó un lugar en ${clase.actividad.nombre}`,
    texto: `Es ${cuando(clase.inicio)}. Confirmalo antes de las ${laHora(hasta)} del ${elDia(dia)} o pasa a otra persona.`,
  }
}

export const avisoParaTodos = (clase) => ({
  tipo: 'CLASE', clave: `libre:${clase.id}`, titulo: `Hay un lugar en ${clase.actividad.nombre}`, texto: `Es ${cuando(clase.inicio)}. Queda para la primera persona que lo tome.`,
})

export const avisoCancelada = (clase) => ({
  tipo: 'CLASE', clave: `cancelada:${clase.id}`, titulo: `Se canceló ${clase.actividad.nombre}`, texto: `Era ${cuando(clase.inicio)}. Podés reservar otra clase desde la app.`,
})
