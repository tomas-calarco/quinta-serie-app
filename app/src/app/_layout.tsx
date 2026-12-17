import { Barlow_400Regular, Barlow_500Medium, Barlow_700Bold } from '@expo-google-fonts/barlow';
import { BarlowCondensed_800ExtraBold } from '@expo-google-fonts/barlow-condensed';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Pantalla, Problema } from '@/componentes/ui';
import { ProveedorSesion, useSesion } from '@/lib/sesion';
import { color } from '@/tema';

SplashScreen.preventAutoHideAsync();

function Navegacion() {
  const { usuario, cargando, errorConexion, reintentar } = useSesion();
  const [fuentesListas, errorFuentes] = useFonts({ Barlow_400Regular, Barlow_500Medium, Barlow_700Bold, BarlowCondensed_800ExtraBold });
  // Si las letras no cargan, la app se usa igual con las del sistema
  const listo = (fuentesListas || Boolean(errorFuentes)) && !cargando;

  useEffect(() => {
    if (listo) SplashScreen.hideAsync();
  }, [listo]);

  if (!listo) return null;
  if (errorConexion) return <Pantalla><Problema mensaje={errorConexion} reintentar={reintentar} /></Pantalla>;

  // Sin sesión solo se ve el login; con sesión, solo las pantallas del socio (y el servidor lo vuelve a chequear)
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.papel }, animation: 'fade' }}>
      <Stack.Protected guard={!usuario}>
        <Stack.Screen name="index" />
        <Stack.Screen name="activar" />
      </Stack.Protected>
      <Stack.Protected guard={Boolean(usuario)}>
        <Stack.Screen name="socio" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <ProveedorSesion>
      <StatusBar style="dark" />
      <Navegacion />
    </ProveedorSesion>
  );
}
