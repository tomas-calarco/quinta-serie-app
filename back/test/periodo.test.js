import { test } from 'node:test'
import assert from 'node:assert/strict'
import { periodoDePago } from '../src/reglas/periodo.js'

const AHORA = new Date('2026-12-17T15:00:00Z')

test('si paga antes o en gracia, el mes sigue desde el vencimiento', () => {
  assert.deepEqual(periodoDePago('2026-12-29', AHORA), { desde: '2026-12-29', hasta: '2027-01-29', puede: true })
  assert.deepEqual(periodoDePago('2026-12-14', AHORA), { desde: '2026-12-14', hasta: '2027-01-14', puede: true })
})

test('si ya debía, el mes arranca el día que paga', () => {
  assert.deepEqual(periodoDePago('2026-12-13', AHORA), { desde: '2026-12-17', hasta: '2027-01-17', puede: true })
})

test('no deja pagar si ya tiene pago el mes que viene', () => {
  assert.equal(periodoDePago('2027-01-17', AHORA).puede, true)
  assert.equal(periodoDePago('2027-01-18', AHORA).puede, false)
})
