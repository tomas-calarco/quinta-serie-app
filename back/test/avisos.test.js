import assert from 'node:assert/strict'
import test from 'node:test'
import { avisoDeCuota, avisoLugar, avisoRecordatorio, momentoRecordatorio } from '../src/reglas/avisos.js'
import { momentoEnArgentina as m } from '../src/reglas/fechas.js'

test('la cuota se avisa 3 días antes, el día que vence y el último día de gracia', () => {
  const aviso = (hoy, seRenueva = false) => avisoDeCuota({ venceEl: '2026-12-29', seRenueva }, hoy)
  assert.equal(aviso('2026-12-26').titulo, 'Tu cuota vence el 29 de diciembre')
  assert.equal(aviso('2026-12-29').texto, 'Si no llegás a pagarla, podés entrar hasta el 1 de enero.')
  assert.equal(aviso('2027-01-01').titulo, 'Podés entrar hasta hoy, 1 de enero')
  for (const dia of ['2026-12-25', '2026-12-27', '2026-12-30', '2027-01-02']) assert.equal(aviso(dia), null)
})

test('con renovación automática no se pide pagar, salvo que el cobro no haya salido', () => {
  const aviso = (hoy) => avisoDeCuota({ venceEl: '2026-12-29', seRenueva: true }, hoy)
  assert.equal(aviso('2026-12-26').titulo, 'Tu cuota se renueva el 29 de diciembre')
  assert.equal(aviso('2026-12-29'), null)
  assert.ok(aviso('2027-01-01'))
})

test('la clase se recuerda 2 horas y media antes, y las de la mañana la noche anterior', () => {
  const recordar = (hora) => momentoRecordatorio(m('2026-12-17', hora)).toISOString()
  assert.equal(recordar('19:00'), m('2026-12-17', '16:30').toISOString())
  assert.equal(recordar('10:30'), m('2026-12-17', '08:00').toISOString())
  assert.equal(recordar('10:00'), m('2026-12-16', '21:00').toISOString())
  assert.equal(recordar('08:00'), m('2026-12-16', '21:00').toISOString())
  assert.equal(recordar('01:00'), m('2026-12-16', '22:30').toISOString())
})

test('los avisos de clases dicen el día y la hora de Argentina', () => {
  const clase = { id: 1, inicio: m('2026-12-18', '20:00'), actividad: { nombre: 'Spinning' } }
  assert.equal(avisoLugar(clase, 7, m('2026-12-17', '14:30')).texto, 'Es el viernes 18 a las 20:00. Confirmalo antes de las 14:30 del jueves 17 o pasa a otra persona.')
  assert.equal(avisoRecordatorio(clase, m('2026-12-18', '18:00')).titulo, 'Tenés Spinning el viernes 18 a las 20:00')
})
