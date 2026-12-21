import { prisma } from '../db.js'
import { MODO_DEMO } from '../config.js'

// Primero se guarda el aviso en la bandeja y después sale la notificación al celular.
// Así, si la notificación falla, el aviso no se pierde.

// Guarda avisos. Cada uno: { socioId, tipo, clave, titulo, texto }. Si ya existía esa clave para ese socio, no se repite.
export const guardarAvisos = (tx, avisos) => avisos.length ? tx.aviso.createMany({ data: avisos, skipDuplicates: true }) : null

// Notificaciones por el servicio de Expo (llegan aunque la app esté cerrada)
const URL_EXPO = 'https://exp.host/--/api/v2/push/send'
const POR_PEDIDO = 100
const HORA = 60 * 60 * 1000

export const tokenPushValido = (t) => typeof t === 'string' && t.length <= 200 && /^Expo(nent)?PushToken\[[^\]\s]+\]$/.test(t)

// En la demo cualquiera puede escribir novedades desde el panel: al celular va un texto fijo
const alCelular = ({ tipo, titulo, texto }) =>
  MODO_DEMO && tipo === 'NOVEDAD' ? { title: 'Quinta Serie', body: 'Hay una novedad del gimnasio.' } : { title: titulo, body: texto }

// Manda los avisos que todavía no salieron. Nunca falla: si Expo no responde, se anota y sigue.
export async function enviarPendientes(ahora = new Date()) {
  try {
    // Cada aviso lo toma un solo proceso. Si algo quedó sin mandar por más de una hora, ya no sirve como notificación.
    const avisos = (await prisma.aviso.updateManyAndReturn({ where: { enviadoEn: null }, data: { enviadoEn: ahora } })).filter((a) => ahora - a.creadoEn < HORA)
    if (!avisos.length) return
    const dispositivos = await prisma.dispositivo.findMany({
      where: { usuario: { socio: { id: { in: avisos.map((a) => a.socioId) } } } }, select: { token: true, usuario: { select: { socio: { select: { id: true } } } } },
    })
    const mensajes = avisos.flatMap((a) => dispositivos
      .filter((d) => d.usuario.socio.id === a.socioId)
      .map((d) => ({ to: d.token, ...alCelular(a), data: { tipo: a.tipo }, channelId: 'avisos', sound: 'default' })))
    const grupos = Array.from({ length: Math.ceil(mensajes.length / POR_PEDIDO) }, (_, n) => mensajes.slice(n * POR_PEDIDO, (n + 1) * POR_PEDIDO))
    await Promise.all(grupos.map(mandar))
  } catch (error) {
    console.error(`No se pudieron mandar las notificaciones: ${error.message}`)
  }
}

async function mandar(mensajes) {
  const res = await fetch(URL_EXPO, {
    method: 'POST', headers: { 'Content-Type': 'application/json', accept: 'application/json' }, body: JSON.stringify(mensajes), signal: AbortSignal.timeout(4000),
  })
  if (!res.ok) throw new Error(`Expo respondió ${res.status}`)
  const { data } = await res.json()
  // Los celulares que desinstalaron la app se borran de la lista
  const viejos = (data ?? []).flatMap((r, i) => (r.details?.error === 'DeviceNotRegistered' ? [mensajes[i].to] : []))
  if (viejos.length) await prisma.dispositivo.deleteMany({ where: { token: { in: viejos } } })
}
