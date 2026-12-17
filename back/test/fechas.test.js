import { test } from 'node:test'
import assert from 'node:assert/strict'
import { diaEnArgentina, diaDeLaSemana, diasEntre, inicioDelMes, momentoEnArgentina, sumarDias, sumarMeses } from '../src/reglas/fechas.js'

test('a las 23:30 de Argentina sigue siendo el mismo día, aunque en UTC ya sea el siguiente', () => {
  assert.equal(diaEnArgentina(new Date('2026-12-18T02:30:00Z')), '2026-12-17')
  assert.equal(diaEnArgentina(new Date('2026-12-18T03:00:00Z')), '2026-12-18')
})

test('suma y resta días cruzando meses y años', () => {
  assert.equal(sumarDias('2026-12-30', 3), '2027-01-02')
  assert.equal(diasEntre('2026-12-30', '2027-01-02'), 3)
  assert.equal(diasEntre('2026-12-17', '2026-12-15'), -2)
})

test('suma meses conservando el día, o el último si el mes es más corto', () => {
  assert.equal(sumarMeses('2026-12-29', 1), '2027-01-29')
  assert.equal(sumarMeses('2027-01-31', 1), '2027-02-28')
  assert.equal(sumarMeses('2028-01-31', 1), '2028-02-29')
  assert.equal(sumarMeses('2027-03-31', -1), '2027-02-28')
})

test('pasa horas de Argentina a momentos exactos', () => {
  assert.equal(momentoEnArgentina('2026-12-17', '19:00').toISOString(), '2026-12-17T22:00:00.000Z')
  assert.equal(inicioDelMes('2026-12-17').toISOString(), '2026-12-01T03:00:00.000Z')
  assert.equal(diaDeLaSemana('2026-12-17'), 4)
})
