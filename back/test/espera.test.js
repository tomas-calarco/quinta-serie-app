import assert from 'node:assert/strict'
import test from 'node:test'
import { cancelarHasta, guardarHasta, motivoNoReserva, plazoParaConfirmar } from '../src/reglas/espera.js'
import { momentoEnArgentina as m } from '../src/reglas/fechas.js'

const plazo = (hora) => plazoParaConfirmar(m('2026-12-17', hora)).toISOString()

test('de día hay 30 minutos para confirmar', () => {
  assert.equal(plazo('14:00'), m('2026-12-17', '14:30').toISOString())
  assert.equal(plazo('21:30'), m('2026-12-17', '22:00').toISOString())
})

test('de 22 a 8 el reloj se frena', () => {
  assert.equal(plazo('21:45'), m('2026-12-18', '08:15').toISOString())
  assert.equal(plazo('22:00'), m('2026-12-18', '08:30').toISOString())
  assert.equal(plazo('23:50'), m('2026-12-18', '08:30').toISOString())
  assert.equal(plazo('03:00'), m('2026-12-17', '08:30').toISOString())
  assert.equal(plazo('08:00'), m('2026-12-17', '08:30').toISOString())
})

test('cerca de la clase el lugar no se guarda: es del primero que lo toma', () => {
  const clase = m('2026-12-17', '19:00')
  assert.equal(guardarHasta(m('2026-12-17', '17:59'), clase).toISOString(), m('2026-12-17', '18:29').toISOString())
  assert.equal(guardarHasta(m('2026-12-17', '18:00'), clase), null)
  // A la noche, para una clase de las 8: la pausa no deja tiempo
  assert.equal(guardarHasta(m('2026-12-17', '23:00'), m('2026-12-18', '08:00')), null)
  assert.ok(guardarHasta(m('2026-12-17', '23:00'), m('2026-12-18', '10:00')))
})

test('se cancela hasta 2 horas antes', () => {
  assert.equal(cancelarHasta(m('2026-12-17', '19:00')).toISOString(), m('2026-12-17', '17:00').toISOString())
})

test('quién puede reservar', () => {
  const libre = { incluyeClases: true }
  const musculacion = { incluyeClases: false }
  const socio = { activo: true, cuota: { estado: 'AL_DIA' }, plan: libre, planSiguiente: null, cambiaEl: '2026-12-29' }
  const motivo = (cambios, dia = '2026-12-20') => motivoNoReserva({ ...socio, ...cambios }, dia)
  assert.equal(motivo({}), null)
  assert.equal(motivo({ cuota: { estado: 'GRACIA' } }), null)
  assert.equal(motivo({ cuota: { estado: 'DEBE' } }), 'DEBE')
  assert.equal(motivo({ plan: musculacion }), 'PLAN')
  assert.equal(motivo({ activo: false }), 'BAJA')
  assert.equal(motivo({ planSiguiente: musculacion }, '2026-12-29'), null)
  assert.equal(motivo({ planSiguiente: musculacion }, '2026-12-30'), 'PLAN_SIGUIENTE')
})
