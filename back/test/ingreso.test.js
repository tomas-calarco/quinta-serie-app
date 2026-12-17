import { test } from 'node:test'
import assert from 'node:assert/strict'
import { codigosQr, leerQr } from '../src/reglas/qr.js'
import { decidirIngreso } from '../src/reglas/ingreso.js'
import { huellaActivacion, nuevoCodigoActivacion } from '../src/reglas/activacion.js'

const SECRETO = 'clave-de-prueba'
const T0 = new Date('2026-12-17T22:00:00Z')
const mas = (segundos) => new Date(T0.getTime() + segundos * 1000)

test('el QR sirve en su ventana y en la siguiente, y después vence', () => {
  const [{ codigo }] = codigosQr(SECRETO, 148, T0)
  assert.deepEqual(leerQr(SECRETO, codigo, T0), { socioId: 148 })
  assert.deepEqual(leerQr(SECRETO, codigo, mas(39)), { socioId: 148 })
  assert.deepEqual(leerQr(SECRETO, codigo, mas(40)), { error: 'VENCIDO' })
})

test('un código adelantado todavía no sirve', () => {
  const codigos = codigosQr(SECRETO, 148, T0)
  assert.equal(codigos.length, 15)
  assert.deepEqual(leerQr(SECRETO, codigos[3].codigo, T0), { error: 'VENCIDO' })
  assert.deepEqual(leerQr(SECRETO, codigos[3].codigo, mas(60)), { socioId: 148 })
})

test('no se puede cambiar el socio, el momento ni la firma', () => {
  const [{ codigo }] = codigosQr(SECRETO, 148, T0)
  const [, , ventana, firma] = codigo.split('.')
  for (const falso of [`QS1.149.${ventana}.${firma}`, `QS1.148.${Number(ventana) + 1}.${firma}`, codigo.slice(0, -1), `${codigo}x`, '', 'hola', 'https://otro.com']) {
    assert.deepEqual(leerQr(SECRETO, falso, T0), { error: 'INVALIDO' }, falso)
  }
  assert.deepEqual(leerQr('otra-clave', codigo, T0), { error: 'INVALIDO' })
})

test('pasa al día y en gracia; no pasa si debe o está de baja', () => {
  const con = (estado, activo = true) => decidirIngreso({ activo, cuota: { estado }, ultimoIngreso: null, ahora: T0 })
  assert.deepEqual(con('AL_DIA'), { pasa: true, motivo: 'AL_DIA' })
  assert.deepEqual(con('GRACIA'), { pasa: true, motivo: 'GRACIA' })
  assert.deepEqual(con('DEBE'), { pasa: false, motivo: 'DEBE' })
  assert.deepEqual(con('AL_DIA', false), { pasa: false, motivo: 'BAJA' })
})

test('si acaba de entrar avisa, y a los 10 minutos vuelve a pasar', () => {
  const con = (ahora) => decidirIngreso({ activo: true, cuota: { estado: 'AL_DIA' }, ultimoIngreso: T0, ahora }).motivo
  assert.equal(con(mas(5)), 'REPETIDO')
  assert.equal(con(mas(600)), 'AL_DIA')
})

test('el código de activación se puede escribir en minúsculas y sin guion', () => {
  const codigo = nuevoCodigoActivacion()
  assert.match(codigo, /^[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/)
  const huella = huellaActivacion(SECRETO, codigo)
  assert.equal(huellaActivacion(SECRETO, ` ${codigo.toLowerCase().replace('-', ' ')} `), huella)
  assert.equal(huellaActivacion(SECRETO, 'ABC'), null)
  assert.equal(huellaActivacion(SECRETO, undefined), null)
})
