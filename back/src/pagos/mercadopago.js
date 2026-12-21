import { createHmac, timingSafeEqual } from 'node:crypto'
import { REGLAS } from '../config.js'

// Habla con la API de Orders de Mercado Pago (Checkout Pro) con fetch, sin librerías extra.
// Es la misma lógica de Grano Negro, adaptada a la cuota del gimnasio.
// Docs: https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/create-order
// El token (MP_ACCESS_TOKEN) solo vive en el servidor: la app nunca lo ve.
// Una orden está pagada cuando su estado es "processed" y el detalle "accredited".

const API = 'https://api.mercadopago.com'

export const mpActivo = () => Boolean(process.env.MP_ACCESS_TOKEN)
const urlApp = () => (process.env.URL_APP || 'http://localhost:8091').replace(/\/$/, '')

export class ErrorMercadoPago extends Error {
  constructor(mensaje, estado) {
    super(mensaje)
    this.estado = estado
  }
}

async function pedirMp(ruta, { metodo = 'GET', datos, idempotencia } = {}) {
  let respuesta
  try {
    respuesta = await fetch(`${API}${ruta}`, {
      method: metodo,
      headers: {
        Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}`,
        accept: 'application/json',
        ...(datos && { 'Content-Type': 'application/json' }),
        // Si el mismo pedido de creación se manda dos veces, Mercado Pago no crea dos órdenes
        ...(idempotencia && { 'X-Idempotency-Key': idempotencia }),
      },
      body: datos ? JSON.stringify(datos) : undefined,
      signal: AbortSignal.timeout(10000),
    })
  } catch (error) {
    throw new ErrorMercadoPago(`No se pudo conectar con Mercado Pago: ${error.message}`)
  }
  const cuerpo = await respuesta.json().catch(() => ({}))
  if (respuesta.status === 404) return null
  if (!respuesta.ok) {
    // Solo anotamos el código y el motivo, nunca el token
    const detalle = cuerpo.errors?.map((e) => `${e.code}: ${e.message}`).join('; ') || cuerpo.message || cuerpo.error || 'sin detalle'
    throw new ErrorMercadoPago(`Mercado Pago respondió ${respuesta.status}: ${detalle}`, respuesta.status)
  }
  return cuerpo
}

// Los montos van como texto con dos decimales ("7500.00")
const monto = (pesos) => `${pesos}.00`

const titulo = (pago) => (pago.tipo === 'DIFERENCIA' ? `Cambio a ${pago.planNombre}` : `Cuota mensual ${pago.planNombre}`)

// Arma la orden con el monto que guardó el servidor en el pago. Devuelve { id, url }.
export async function crearOrden(pago) {
  // Al volver de pagar, la pantalla Cuota confirma el pago con el servidor
  const vuelta = `${urlApp()}/socio/cuota`
  const orden = await pedirMp('/v1/orders', {
    metodo: 'POST',
    idempotencia: pago.mpReferencia,
    datos: {
      type: 'online',
      processing_mode: 'manual', // lo que pide la documentación para Checkout Pro
      external_reference: `quinta-serie-${pago.mpReferencia}`,
      total_amount: monto(pago.monto),
      description: `${titulo(pago)} · Quinta Serie`,
      expiration_time: `PT${REGLAS.minutosLinkPago}M`,
      items: [{ external_code: 'cuota', title: titulo(pago), quantity: 1, unit_price: monto(pago.monto) }],
      config: {
        online: {
          success_url: vuelta,
          failure_url: vuelta,
          pending_url: vuelta,
          // La vuelta automática solo funciona con direcciones públicas (https)
          ...(vuelta.startsWith('https://') && { auto_return: 'approved' }),
        },
        // Sin efectivo en Rapipago o Pago Fácil: se acredita días después. El efectivo se paga en recepción.
        payment_method: { not_allowed_types: ['ticket', 'atm'] },
      },
    },
  })
  if (!orden?.id || !orden.checkout_url) throw new ErrorMercadoPago('La orden vino sin link de pago')
  return { id: orden.id, url: orden.checkout_url }
}

// Trae una orden por su id. Devuelve null si no existe.
export function buscarOrden(id) {
  return pedirMp(`/v1/orders/${encodeURIComponent(id)}`)
}

export const estaPagada = (orden) => orden?.status === 'processed' && orden?.status_detail === 'accredited'

// ---------- Suscripciones (renovación automática) ----------
// Docs: https://www.mercadopago.com.ar/developers/es/docs/subscriptions/overview

// Queda pendiente hasta que el socio la autoriza en la dirección que devuelve. El email tiene que ser el de su cuenta de Mercado Pago.
export async function crearSuscripcion({ referencia, monto, desde }, { email, plan }) {
  const vuelta = `${urlApp()}/socio/cuota`
  const creada = await pedirMp('/preapproval', {
    metodo: 'POST',
    idempotencia: referencia,
    datos: {
      reason: `Cuota ${plan} · Quinta Serie`.slice(0, 60),
      external_reference: `quinta-serie-${referencia}`,
      payer_email: email,
      // Mercado Pago no acepta localhost: en tu compu, al terminar hay que volver a la app a mano
      back_url: vuelta.startsWith('https://') ? vuelta : 'https://www.mercadopago.com.ar',
      status: 'pending',
      // El primer cobro es el día que vence la cuota, al mediodía
      auto_recurring: { frequency: 1, frequency_type: 'months', transaction_amount: monto, currency_id: 'ARS', start_date: `${desde.toISOString().slice(0, 10)}T15:00:00.000Z` },
    },
  })
  if (!creada?.id || !creada.init_point) throw new ErrorMercadoPago('La suscripción vino sin link para autorizar')
  return { id: creada.id, url: creada.init_point }
}

export const buscarSuscripcion = (id) => pedirMp(`/preapproval/${encodeURIComponent(id)}`)
// Cambia el monto o el estado. "cancelled" no tiene vuelta atrás.
export const cambiarSuscripcion = (id, datos) => pedirMp(`/preapproval/${encodeURIComponent(id)}`, { metodo: 'PUT', datos })
export const buscarCobros = async (id) => (await pedirMp(`/authorized_payments/search?preapproval_id=${encodeURIComponent(id)}`))?.results ?? []
export const buscarCobro = (id) => pedirMp(`/authorized_payments/${encodeURIComponent(id)}`)
export const buscarPago = (id) => pedirMp(`/v1/payments/${encodeURIComponent(id)}`)

// Comprueba la firma de un aviso (webhook): que lo mandó Mercado Pago y no cualquiera
export function firmaValida(req, idDato) {
  const secreto = process.env.MP_WEBHOOK_SECRET
  // Sin clave configurada solo se aceptan en tu compu. Publicado, se rechazan: el pago igual se confirma al abrir la app.
  if (!secreto) return !process.env.VERCEL
  const firma = String(req.get('x-signature') ?? '')
  const partes = Object.fromEntries(firma.split(',').map((p) => p.split('=').map((x) => x.trim())))
  if (!partes.ts || !partes.v1) return false
  const idRequest = req.get('x-request-id')
  const id = /^[a-z0-9]+$/i.test(idDato) ? idDato.toLowerCase() : idDato
  const manifiesto = `id:${id};${idRequest ? `request-id:${idRequest};` : ''}ts:${partes.ts};`
  const esperada = createHmac('sha256', secreto).update(manifiesto).digest('hex')
  const a = Buffer.from(esperada)
  const b = Buffer.from(partes.v1)
  return a.length === b.length && timingSafeEqual(a, b)
}
