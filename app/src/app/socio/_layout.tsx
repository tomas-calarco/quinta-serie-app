import { router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useEffect } from 'react';
import { BarraPestanas, PESTANAS } from '@/componentes/pestanas';
import { activarNotificaciones, alTocarNotificacion } from '@/lib/avisos';
import { useSesion } from '@/lib/sesion';
import { color } from '@/tema';

export default function LayoutSocio() {
  const { token } = useSesion();
  // Si ya dio el permiso, este celular queda anotado para esta cuenta. Sin conexión, se prueba la próxima vez.
  useEffect(() => {
    if (token) activarNotificaciones(token, false).catch(() => {});
  }, [token]);
  useEffect(() => alTocarNotificacion((tipo) => router.navigate(tipo === 'CLASE' ? '/socio/clases' : tipo === 'CUOTA' ? '/socio/cuota' : '/socio/avisos')), []);

  return (
    <Tabs tabBar={(props) => <BarraPestanas {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: color.papel } }}>
      {PESTANAS.map((p) => <Tabs.Screen key={p.name} name={p.name} options={{ title: p.titulo }} />)}
    </Tabs>
  );
}
