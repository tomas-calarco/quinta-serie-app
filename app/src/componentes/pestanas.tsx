import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSinLeer } from '@/lib/use-sin-leer';
import { ANCHO_MAXIMO_WEB, color, fuente } from '@/tema';
import { Icono, type NombreIcono } from './dibujos';
import { foco } from './ui';

export const PESTANAS: { name: string; titulo: string; icono: NombreIcono }[] = [
  { name: 'index', titulo: 'Inicio', icono: 'inicio' },
  { name: 'clases', titulo: 'Clases', icono: 'clases' },
  { name: 'qr', titulo: 'Mi QR', icono: 'qr' },
  { name: 'cuota', titulo: 'Cuota', icono: 'cuota' },
  { name: 'avisos', titulo: 'Avisos', icono: 'avisos' },
];

// Barra de pestañas de DESIGN.md: la activa en azul, con una raya arriba
export function BarraPestanas({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const abierta = state.routes[state.index].name;
  const sinLeer = useSinLeer(abierta);
  // En la web, el título de la pestaña del navegador dice en qué pantalla está
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    document.title = `${PESTANAS.find((p) => p.name === abierta)?.titulo ?? 'Inicio'} · Quinta Serie`;
  }, [abierta]);
  return (
    <View style={[estilos.barra, { paddingBottom: insets.bottom }]}>
      <View role="tablist" style={estilos.fila}>
        {state.routes.map((ruta, i) => {
          const p = PESTANAS.find((x) => x.name === ruta.name);
          if (!p) return null;
          const activa = state.index === i;
          const tinta = activa ? color.azul : color.gris;
          const nuevos = ruta.name === 'avisos' ? sinLeer : 0;
          const abrir = () => {
            const evento = emitter.emit({ type: 'tabPress', target: ruta.key, canPreventDefault: true });
            if (!activa && !evento.defaultPrevented) navigateToTab(ruta.key);
          };
          return (
            <Pressable
              key={ruta.key}
              role="tab"
              aria-selected={activa}
              aria-label={nuevos ? `${p.titulo}, ${nuevos} sin leer` : p.titulo}
              onPress={abrir}
              style={({ focused }: { pressed: boolean; focused?: boolean }) => [estilos.pestana, activa && estilos.activa, focused && foco, focused && estilos.focoAdentro]}
            >
              <View>
                <Icono nombre={p.icono} tinta={tinta} />
                {nuevos ? <Text style={estilos.nuevos}>{nuevos > 9 ? '9+' : nuevos}</Text> : null}
              </View>
              <Text style={[estilos.texto, { color: tinta }, activa && { fontFamily: fuente.textoBold }]}>{p.titulo}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  barra: { backgroundColor: color.blanco, borderTopWidth: 1, borderTopColor: color.borde },
  fila: { flexDirection: 'row', width: '100%', maxWidth: Platform.OS === 'web' ? ANCHO_MAXIMO_WEB : undefined, alignSelf: 'center' },
  pestana: { flex: 1, alignItems: 'center', gap: 4, paddingTop: 8, paddingBottom: 10, marginTop: -1, borderTopWidth: 3, borderTopColor: 'transparent' },
  activa: { borderTopColor: color.azul },
  focoAdentro: { outlineOffset: -3 } as object,
  nuevos: {
    position: 'absolute', top: -6, left: 14, minWidth: 20, height: 20, paddingHorizontal: 4, borderRadius: 10, overflow: 'hidden',
    backgroundColor: color.azul, color: color.blanco, fontFamily: fuente.textoBold, fontSize: 14, lineHeight: 20, textAlign: 'center',
  },
  texto: { fontFamily: fuente.texto, fontSize: 14, lineHeight: 20 },
});
