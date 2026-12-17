// Dirección del back. En el celular con Expo Go, "localhost" es el celular:
// hay que poner la IP de la compu en EXPO_PUBLIC_API_URL (ver .env.example).
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3011';

export type Usuario = { id: number; email: string; nombre: string; rol: 'SOCIO' | 'RECEPCION' };

// Los días vienen como "2026-12-29", en calendario de Argentina
export type Cuota = { estado: 'AL_DIA' | 'GRACIA' | 'DEBE'; venceEl: string; graciaHasta: string; diasRestantes: number };
export type Inicio = {
  hoy: string;
  socio: { nombre: string; numero: number; plan: { nombre: string; incluyeClases: boolean } };
  cuota: Cuota;
  proximaClase: { id: number; actividad: string; profe: string; inicio: string; dia: string } | null;
  entrenamientosDelMes: number;
};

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
