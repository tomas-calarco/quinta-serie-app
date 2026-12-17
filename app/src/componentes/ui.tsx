import { useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View, type TextInputProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ANCHO_MAXIMO_WEB, MARGEN, color, espacio, fuente, radio, tipo } from '@/tema';
import type { Cuota } from '@/lib/api';
import { Icono, type NombreIcono } from './dibujos';

// Contenedor de cada pantalla: márgenes seguros, desplazamiento y, en la web, ancho de celular
export function Pantalla({ children }: { children: ReactNode }) {
  return (
    <SafeAreaView style={estilos.fondo} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={estilos.columna} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function Titulo({ children }: { children: ReactNode }) {
  return <Text role="heading" aria-level={1} style={tipo.titulo}>{children}</Text>;
}

// Parte de una pantalla, separada por una línea y con su título
export function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <View style={estilos.seccion}>
      <Text role="heading" aria-level={2} style={tipo.subtitulo}>{titulo}</Text>
      {children}
    </View>
  );
}

type BotonProps = {
  texto: string;
  onPress: () => void;
  variante?: 'primario' | 'secundario' | 'quieto';
  // Lo que dice mientras trabaja, por ejemplo "Entrando…"
  textoCargando?: string;
  cargando?: boolean;
  deshabilitado?: boolean;
};

export function Boton({ texto, onPress, variante = 'primario', cargando, textoCargando = 'Cargando…', deshabilitado }: BotonProps) {
  const inactivo = Boolean(deshabilitado || cargando);
  return (
    <Pressable
      role="button"
      onPress={onPress}
      disabled={inactivo}
      aria-disabled={inactivo}
      aria-busy={cargando}
      style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [
        estilos.boton,
        variante === 'secundario' && estilos.botonSecundario,
        variante === 'quieto' && estilos.botonQuieto,
        inactivo && variante !== 'quieto' && estilos.botonInactivo,
        pressed && (variante === 'primario' ? estilos.primarioPresionado : variante === 'secundario' && estilos.secundarioPresionado),
        focused && foco,
      ]}
    >
      <Text
        style={[
          estilos.botonTexto,
          variante === 'secundario' && { color: color.tinta },
          variante === 'quieto' && estilos.quietoTexto,
          inactivo && { color: color.gris },
        ]}
      >
        {cargando ? textoCargando : texto}
      </Text>
    </Pressable>
  );
}

export function Campo({ etiqueta, error, ...props }: TextInputProps & { etiqueta: string; error?: boolean }) {
  const [enfocado, setEnfocado] = useState(false);
  return (
    <View style={{ gap: espacio[2] }}>
      <Text style={tipo.fuerte}>{etiqueta}</Text>
      <TextInput
        accessibilityLabel={etiqueta}
        aria-invalid={error}
        selectionColor={color.azul}
        {...props}
        onFocus={(e) => { setEnfocado(true); props.onFocus?.(e); }}
        onBlur={(e) => { setEnfocado(false); props.onBlur?.(e); }}
        style={[estilos.input, error && estilos.inputError, enfocado && foco]}
      />
    </View>
  );
}

type OpcionProps = { titulo: string; dato: string; detalle: string; elegida: boolean; deshabilitada?: boolean; onPress: () => void };

// Una opción para elegir entre varias. Va dentro de un View con role="radiogroup".
export function Opcion({ titulo, dato, detalle, elegida, deshabilitada, onPress }: OpcionProps) {
  const elegir = () => {
    if (!elegida) onPress();
  };
  // En la web, la barra espaciadora también elige, como en cualquier formulario
  const alApretar = (e: { key: string; preventDefault: () => void }) => {
    if (e.key !== ' ') return;
    e.preventDefault();
    if (!deshabilitada) elegir();
  };
  const teclado = Platform.OS === 'web' ? ({ onKeyDown: alApretar } as object) : {};
  return (
    <Pressable
      role="radio"
      aria-checked={elegida}
      aria-disabled={deshabilitada}
      disabled={deshabilitada}
      onPress={elegir}
      {...teclado}
      style={({ focused }: { pressed: boolean; focused?: boolean }) => [estilos.opcion, elegida && estilos.opcionElegida, focused && foco]}
    >
      <View style={[estilos.redondo, elegida && { borderColor: color.azul }]}>{elegida ? <View style={estilos.punto} /> : null}</View>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', gap: espacio[2] }}>
          <Text style={[tipo.fuerte, { flex: 1 }]}>{titulo}</Text>
          <Text style={tipo.fuerte}>{dato}</Text>
        </View>
        <Text style={tipo.chico}>{detalle}</Text>
      </View>
    </Pressable>
  );
}

// Interruptor con su etiqueta
export function Interruptor({ etiqueta, prendido, deshabilitado, onCambiar }: { etiqueta: string; prendido: boolean; deshabilitado?: boolean; onCambiar: (v: boolean) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio[3], minHeight: 48 }}>
      <Text style={[tipo.fuerte, { flex: 1 }]}>{etiqueta}</Text>
      <Switch
        accessibilityLabel={etiqueta}
        value={prendido}
        disabled={deshabilitado}
        onValueChange={onCambiar}
        trackColor={{ true: color.azul, false: color.gris }}
        thumbColor={color.blanco}
        {...(Platform.OS === 'web' ? ({ activeThumbColor: color.blanco } as object) : {})}
      />
    </View>
  );
}

export function MensajeError({ children }: { children: ReactNode }) {
  return <Text role="alert" style={[tipo.cuerpo, { fontFamily: fuente.textoMedio, color: color.rojoTexto }]}>{children}</Text>;
}

// No se pudieron traer los datos: qué pasó y cómo seguir
export function Problema({ mensaje, reintentar }: { mensaje: string; reintentar: () => void }) {
  return (
    <View style={{ gap: espacio[3], alignItems: 'flex-start' }}>
      <MensajeError>{mensaje}</MensajeError>
      <Boton texto="Reintentar" variante="secundario" onPress={reintentar} />
    </View>
  );
}

const ESTADOS: Record<Cuota['estado'], { texto: string; icono: NombreIcono; fondo: string; tinta: string }> = {
  AL_DIA: { texto: 'Al día', icono: 'si', fondo: color.verdeSuave, tinta: color.verdeTexto },
  GRACIA: { texto: 'Vencida, en días de gracia', icono: 'atencion', fondo: color.amarilloSuave, tinta: color.amarilloTexto },
  DEBE: { texto: 'Cuota vencida', icono: 'no', fondo: color.rojoSuave, tinta: color.rojoTexto },
};

// El estado nunca depende solo del color: lleva ícono y palabra
export function EstadoCuota({ estado }: { estado: Cuota['estado'] }) {
  const e = ESTADOS[estado];
  return (
    <View style={[estilos.estado, { backgroundColor: e.fondo }]}>
      <Icono nombre={e.icono} tinta={e.tinta} tamano={18} grosor={3} />
      <Text style={[tipo.fuerte, { color: e.tinta }]}>{e.texto}</Text>
    </View>
  );
}

// Contorno de foco para el teclado (solo web)
export const foco = Platform.select({
  web: { outlineWidth: 3, outlineStyle: 'solid', outlineColor: color.azul, outlineOffset: 3 } as object,
  default: {},
});

const estilos = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: color.papel },
  columna: {
    flexGrow: 1,
    width: '100%',
    maxWidth: Platform.OS === 'web' ? ANCHO_MAXIMO_WEB : undefined,
    alignSelf: 'center',
    paddingHorizontal: MARGEN,
    paddingVertical: espacio[4],
  },
  seccion: { marginTop: espacio[4], paddingTop: espacio[3], borderTopWidth: 1, borderTopColor: color.borde, gap: espacio[2] },
  boton: { minHeight: 56, paddingHorizontal: espacio[4], borderRadius: radio.md, backgroundColor: color.azul, alignItems: 'center', justifyContent: 'center' },
  primarioPresionado: { backgroundColor: color.azulOscuro },
  botonSecundario: { backgroundColor: color.blanco, borderWidth: 2, borderColor: color.bordeControl },
  secundarioPresionado: { borderColor: color.tinta },
  botonQuieto: { backgroundColor: 'transparent', minHeight: 48, paddingHorizontal: 0, alignSelf: 'flex-start' },
  botonInactivo: { backgroundColor: color.borde, borderColor: color.borde },
  botonTexto: { fontFamily: fuente.textoBold, fontSize: 18, lineHeight: 24, color: color.blanco },
  quietoTexto: { fontSize: 16, color: color.azul, textDecorationLine: 'underline' },
  input: {
    minHeight: 56,
    paddingHorizontal: espacio[3],
    borderRadius: radio.md,
    borderWidth: 1,
    borderColor: color.bordeControl,
    backgroundColor: color.blanco,
    color: color.tinta,
    fontFamily: fuente.texto,
    fontSize: 16,
  },
  // El borde de 2 está siempre, para que nada se mueva al elegir
  opcion: { flexDirection: 'row', alignItems: 'center', gap: espacio[3], minHeight: 56, padding: espacio[3], borderRadius: radio.md, borderWidth: 2, borderColor: color.borde, backgroundColor: color.blanco },
  opcionElegida: { borderColor: color.azul },
  redondo: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: color.bordeControl, alignItems: 'center', justifyContent: 'center' },
  punto: { width: 10, height: 10, borderRadius: 5, backgroundColor: color.azul },
  inputError: { borderWidth: 2, borderColor: color.rojo },
  estado: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, paddingHorizontal: espacio[2], paddingVertical: espacio[1], borderRadius: radio.sm },
});
