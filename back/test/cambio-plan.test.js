import { test } from 'node:test'
import assert from 'node:assert/strict'
import { diferenciaDePlan } from '../src/reglas/cambio-plan.js'

const pasar = (precioActual, precioNuevo, diasRestantes) => diferenciaDePlan({ precioActual, precioNuevo, diasRestantes })

test('pasar a uno más caro cobra los días que quedan', () => {
  assert.equal(pasar(28000, 38000, 15), 5000)
  assert.equal(pasar(28000, 38000, 30), 10000)
  assert.equal(pasar(28000, 38000, 1), 300)
  assert.equal(pasar(28000, 28001, 1), 100)
})

test('a uno más barato o igual no se cobra nada ahora', () => {
  assert.equal(pasar(38000, 28000, 15), null)
  assert.equal(pasar(38000, 38000, 15), null)
})

test('si vence hoy o ya venció, se paga la cuota completa del plan nuevo', () => {
  assert.equal(pasar(28000, 38000, 0), null)
  assert.equal(pasar(28000, 38000, -5), null)
})
