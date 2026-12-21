// Dirección del back. En el celular con Expo Go, "localhost" es el celular:
// hay que poner la IP de la compu en EXPO_PUBLIC_API_URL (ver .env.example).
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3011';

export type Usuario = { id: number; email: string; nombre: string; rol: 'SOCIO' | 'RECEPCION' };

// Los días vienen como "2026-12-29", en calendario de Argentina
export type Cuota = { estado: 'AL_DIA' | 'GRACIA' | 'DEBE'; venceEl: string; graciaHasta: string; diasRestantes: number };
export type Inicio = {
  // Lugares de clases guardados para confirmar
  ofertas: Clase[];
  hoy: string;
  socio: { nombre: string; numero: number; plan: { nombre: string; incluyeClases: boolean } };
  cuota: Cuota;
  proximaClase: { id: number; actividad: string; profe: string; inicio: string; dia: string } | null;
  entrenamientosDelMes: number;
};

// "diferencia" es lo que se paga para pasar ahora; null si el cambio va con el próximo pago
export type OpcionPlan = { id: number; nombre: string; precio: number; incluyeClases: boolean; actual: boolean; elegido: boolean; diferencia: number | null };
export type DatosCuota = {
  hoy: string;
  cuota: Cuota;
  plan: { id: number; nombre: string; precio: number };
  // "desde" viene solo si ya está pago: el último día con el plan actual
  planSiguiente: { id: number; nombre: string; desde: string | null } | null;
  planes: OpcionPlan[];
  // Qué plan paga, cuánto y qué mes cubre si paga ahora. "puede" es false si ya tiene pago el mes que viene.
  alPagar: { desde: string; hasta: string; puede: boolean; plan: { id: number; nombre: string; precio: number } };
  // PENDIENTE: falta autorizarla en Mercado Pago, en "url"
  renovacion: { estado: 'PENDIENTE' | 'ACTIVA'; url: string | null } | null;
  renovacionDisponible: boolean;
  mercadoPago: boolean;
  esperandoPago: boolean;
  esDemo: boolean;
  pagos: { id: number; dia: string; monto: number; plan: string; tipo: 'CUOTA' | 'DIFERENCIA'; medio: 'EFECTIVO' | 'TRANSFERENCIA' | 'MERCADO_PAGO' | 'DEMO'; automatico: boolean; hasta: string | null }[];
};

export type Clase = {
  id: number;
  dia: string;
  inicio: string;
  actividad: string;
  profe: string;
  cancelada: boolean;
  lugares: number;
  enEspera: number;
  // Mi situación en esta clase. OFRECIDA: hay un lugar guardado para mí hasta "confirmarHasta".
  mia: 'CONFIRMADA' | 'EN_ESPERA' | 'OFRECIDA' | null;
  puesto: number | null;
  confirmarHasta: string | null;
  confirmarDia: string | null;
  sePuedeCancelar: boolean;
};

// Por qué no puede reservar
type Motivo = 'PLAN' | 'DEBE' | 'PLAN_SIGUIENTE' | 'BAJA' | null;
export type DatosClases = { hoy: string; dias: string[]; ofertas: Clase[]; motivo: Motivo; clases: (Clase & { motivo: Motivo })[]; esDemo: boolean };

export type Aviso = { id: number; tipo: 'CUOTA' | 'CLASE' | 'NOVEDAD'; titulo: string; texto: string; dia: string; creadoEn: string; leido: boolean };
export type DatosAvisos = { hoy: string; avisos: Aviso[] };

// Los momentos (ahora, desde, hasta) son milisegundos, en hora del servidor
export type DatosQr = {
  ahora: number;
  codigos: { codigo: string; desde: number; hasta: number }[];
  cuota: Cuota;
  numero: number;
  ultimoIngreso: { id: number; fecha: string; permitido: boolean } | null;
  entrenamientosDelMes: number;
  puedeSimular: boolean;
};

export class ErrorApi extends Error {
  constructor(mensaje: string, public status = 0) {
    super(mensaje);
  }
}

export async function api<T>(ruta: string, opciones: { method?: string; body?: unknown; token?: string | null } = {}): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (opciones.token) headers.Authorization = `Bearer ${opciones.token}`;
  let res: Response;
  try {
    res = await fetch(`${API_URL}${ruta}`, {
      method: opciones.method ?? 'GET',
      headers,
      body: opciones.body ? JSON.stringify(opciones.body) : undefined,
    });
  } catch {
    throw new ErrorApi('No pudimos conectar con el servidor. Revisá tu conexión.');
  }
  const datos = await res.json().catch(() => ({}));
  if (!res.ok) throw new ErrorApi(datos.error ?? 'Algo salió mal. Probá de nuevo.', res.status);
  return datos as T;
}
