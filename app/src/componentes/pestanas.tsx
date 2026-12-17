import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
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
  return (
    <View style={[estilos.barra, { paddingBottom: insets.bottom }]}>
      <View role="tablist" style={estilos.fila}>
        {state.routes.map((ruta, i) => {
          const p = PESTANAS.find((x) => x.name === ruta.name);
          if (!p) return null;
          const activa = state.index === i;
          const tinta = activa ? color.azul : color.gris;
          const abrir = () => {
            const evento = emitter.emit({ type: 'tabPress', target: ruta.key, canPreventDefault: true });
            if (!activa && !evento.defaultPrevented) navigateToTab(ruta.key);
          };
          return (
            <Pressable
              key={ruta.key}
              role="tab"
              aria-selected={activa}
              onPress={abrir}
              style={({ focused }: { pressed: boolean; focused?: boolean }) => [estilos.pestana, activa && estilos.activa, focused && foco, focused && estilos.focoAdentro]}
            >
              <Icono nombre={p.icono} tinta={tinta} />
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
  texto: { fontFamily: fuente.texto, fontSize: 14, lineHeight: 20 },
});
