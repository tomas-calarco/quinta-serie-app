import { aDia, dias } from './fechas.js'

export const pesos = (n) => `$${n.toLocaleString('es-AR')}`
// Al día, cobrar aparece recién en la última semana (igual que en la app)
export const DIAS_PARA_PAGAR = 7
export const MEDIOS = { EFECTIVO: 'Efectivo', TRANSFERENCIA: 'Transferencia', MERCADO_PAGO: 'Mercado Pago', DEMO: 'Pago simulado' }

export const numeroSocio = (n) => String(n).padStart(4, '0')

// Qué le pasa a la cuota, en una frase
export function detalleCuota({ estado, venceEl, graciaHasta, diasRestantes }) {
  if (estado === 'AL_DIA') return diasRestantes === 0 ? 'La cuota vence hoy' : `La cuota vence el ${aDia(venceEl)}`
  if (estado === 'GRACIA') return `La cuota venció el ${aDia(venceEl)}. Puede entrar hasta el ${aDia(graciaHasta)}`
  return `Debe la cuota hace ${dias(-diasRestantes)}`
}

// Más corto, para las listas
export function cuandoVence({ venceEl, diasRestantes }) {
  if (diasRestantes === 0) return 'Vence hoy'
  if (diasRestantes === 1) return 'Vence mañana'
  if (diasRestantes > 1) return `Vence el ${aDia(venceEl)}`
  return `Venció hace ${dias(-diasRestantes)}`
}

const sinTildes = (texto) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

// Busca por nombre (sin importar tildes ni el orden) o por número de socio
export function buscarSocios(socios, texto) {
  const partes = sinTildes(texto).split(/\s+/).filter(Boolean)
  return socios.filter((s) => {
    const donde = sinTildes(`${s.nombre} ${s.email}`)
    return partes.every((p) => (/^\d+$/.test(p) ? String(s.numero).startsWith(String(Number(p))) : donde.includes(p)))
  })
}
export const estadoDe = (socio) => (socio.activo ? socio.cuota.estado : 'BAJA')
