import * as Brightness from 'expo-brightness';
import { useNavigation } from 'expo-router';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

// Sube el brillo al máximo mientras la pantalla está a la vista y "activo" es true, para que la cámara lea bien el QR.
// Al salir vuelve a como estaba. Cambia solo el brillo de la app: no pide permisos. En la web no hace nada.
export function useBrilloAlto(activo: boolean) {
  const navegacion = useNavigation();

  useEffect(() => {
    if (!activo || Platform.OS === 'web') return;
    let alto = false;
    let anterior: number | null = null;
    // De a un cambio por vez y en orden. Si el celular no lo permite, el QR se usa igual.
    let cola = Promise.resolve();
    const enCola = (tarea: () => Promise<void>) => {
      cola = cola.then(tarea).catch(() => {});
    };

    const subir = () => enCola(async () => {
      if (alto) return;
      // iOS no tiene "volver al del sistema": se guarda el que había
      if (Platform.OS === 'ios') anterior = await Brightness.getBrightnessAsync();
      alto = true;
      await Brightness.setBrightnessAsync(1);
    });
    const volver = () => enCola(async () => {
      if (!alto) return;
      alto = false;
      if (Platform.OS === 'android') await Brightness.restoreSystemBrightnessAsync();
      else if (anterior !== null) await Brightness.setBrightnessAsync(anterior);
    });

    if (navegacion.isFocused()) subir();
    const alEntrar = navegacion.addListener('focus', subir);
    const alSalir = navegacion.addListener('blur', volver);
    const alCambiarApp = AppState.addEventListener('change', (estado) => {
      if (estado !== 'active') volver();
      else if (navegacion.isFocused()) subir();
    });
    return () => {
      alEntrar();
      alSalir();
      alCambiarApp.remove();
      volver();
    };
  }, [activo, navegacion]);
}
