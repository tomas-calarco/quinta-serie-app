import { Tabs } from 'expo-router/js-tabs';
import { BarraPestanas, PESTANAS } from '@/componentes/pestanas';
import { color } from '@/tema';

export default function LayoutSocio() {
  return (
    <Tabs tabBar={(props) => <BarraPestanas {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: color.papel } }}>
      {PESTANAS.map((p) => <Tabs.Screen key={p.name} name={p.name} options={{ title: p.titulo }} />)}
    </Tabs>
  );
}
