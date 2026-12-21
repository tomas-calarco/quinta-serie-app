// En la web no hay notificaciones: los avisos se ven en la bandeja
import type { EstadoNotificaciones } from './avisos';

export async function estadoNotificaciones(): Promise<EstadoNotificaciones> {
  return 'no-disponibles';
}
export async function activarNotificaciones(_token: string, _preguntar: boolean): Promise<EstadoNotificaciones> {
  return 'no-disponibles';
}
export async function desactivarNotificaciones(_token: string) {}
export function alTocarNotificacion(_abrir: (tipo: string) => void) {
  return () => {};
}
