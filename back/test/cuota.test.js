import { test } from 'node:test'
import assert from 'node:assert/strict'
import { estadoCuota } from '../src/reglas/cuota.js'

const el = (dia, hora = '12:00') => new Date(`${dia}T${hora}:00-03:00`)

test('el día del vencimiento todavía está al día, hasta las 23:59', () => {
  assert.equal(estadoCuota('2026-12-15', el('2026-12-15', '23:59')).estado, 'AL_DIA')
  assert.equal(estadoCuota('2026-12-15', el('2026-12-15')).diasRestantes, 0)
})

test('tiene 3 días de gracia', () => {
  assert.equal(estadoCuota('2026-12-15', el('2026-12-16', '00:00')).estado, 'GRACIA')
  const ultimo = estadoCuota('2026-12-15', el('2026-12-18', '23:59'))
  assert.equal(ultimo.estado, 'GRACIA')
  assert.equal(ultimo.graciaHasta, '2026-12-18')
})

test('al cuarto día debe', () => {
  assert.equal(estadoCuota('2026-12-15', el('2026-12-19', '00:00')).estado, 'DEBE')
})
