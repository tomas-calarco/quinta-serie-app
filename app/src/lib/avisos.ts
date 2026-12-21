// Notificaciones en el celular, con la app cerrada.
// Funcionan en la app instalada y vinculada con expo.dev (etapa 8). Hasta entonces quedan apagadas y se usa la bandeja.
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { api } from './api';

export type EstadoNotificaciones = 'no-disponibles' | 'sin-preguntar' | 'activas' | 'bloqueadas';

const projectId: string | undefined = Constants.expoConfig?.extra?.eas?.projectId;
// La librería se carga solo si hace falta: en Expo Go no tiene notificaciones
const libreria = () => import('expo-notifications');

let registrado: string | null = null;

export async function estadoNotificaciones(): Promise<EstadoNotificaciones> {
  if (!projectId) return 'no-disponibles';
  try {
    const { granted, canAskAgain } = await (await libreria()).getPermissionsAsync();
    return granted ? 'activas' : canAskAgain ? 'sin-preguntar' : 'bloqueadas';
  } catch {
    return 'no-disponibles';
  }
}

// Le pasa al servidor la dirección de este celular. Solo pide el permiso si "preguntar": lo decide la persona con un botón.
export async function activarNotificaciones(token: string, preguntar: boolean): Promise<EstadoNotificaciones> {
  let estado = await estadoNotificaciones();
  if (estado === 'no-disponibles' || registrado) return estado;
  const N = await libreria();
  if (Platform.OS === 'android') await N.setNotificationChannelAsync('avisos', { name: 'Avisos del gimnasio', importance: N.AndroidImportance.HIGH });
  if (estado === 'sin-preguntar' && preguntar) {
    await N.requestPermissionsAsync();
    estado = await estadoNotificaciones();
  }
  if (estado !== 'activas') return estado;
  // Con la app abierta también se muestra
  N.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) });
  const { data } = await N.getExpoPushTokenAsync({ projectId });
  await api('/api/socio/avisos/dispositivo', { method: 'POST', token, body: { token: data } });
  registrado = data;
  return estado;
}

// Al cerrar sesión, este celular deja de recibir los avisos de esa cuenta
export async function desactivarNotificaciones(token: string) {
  if (!registrado) return;
  const data = registrado;
  registrado = null;
  await api('/api/socio/avisos/dispositivo', { method: 'DELETE', token, body: { token: data } }).catch(() => {});
}

// Al tocar la notificación avisa de qué tipo es. Devuelve la función para dejar de escuchar.
export function alTocarNotificacion(abrir: (tipo: string) => void) {
  if (!projectId) return () => {};
  let activo = true;
  let quitar = () => {};
  libreria()
    .then((N) => {
      if (!activo) return;
      const usar = (r: { notification: { request: { content: { data?: Record<string, unknown> } } } } | null) => {
        if (r) abrir(String(r.notification.request.content.data?.tipo ?? ''));
      };
      // Si la app estaba cerrada y se abrió tocándola
      usar(N.getLastNotificationResponse());
      N.clearLastNotificationResponse();
      const suscripcion = N.addNotificationResponseReceivedListener(usar);
      quitar = () => suscripcion.remove();
    })
    .catch(() => {});
  return () => {
    activo = false;
    quitar();
  };
}
