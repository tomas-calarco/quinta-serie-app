import Svg, { Path } from 'react-native-svg';
import { View } from 'react-native';
import { color } from '@/tema';

// Grupo de palotes: de 1 a 4 rayas, y la quinta (azul) las cruza. Con 5 es el logo.
export function Palotes({ cantidad = 5, alto = 40 }: { cantidad?: number; alto?: number }) {
  const rayas = Math.min(cantidad, 4);
  return (
    <Svg width={alto * 1.1} height={alto} viewBox="0 0 44 40" fill="none" strokeWidth={5} aria-hidden>
      <Path stroke={color.tinta} d={Array.from({ length: rayas }, (_, i) => `M${7 + i * 10} 3v34`).join('')} />
      {cantidad >= 5 ? <Path stroke={color.azul} d="M1 31 43 9" /> : null}
    </Svg>
  );
}

// Cuenta de a cinco: 13 son dos grupos completos y uno de tres
export function Cuenta({ total }: { total: number }) {
  const grupos = Array.from({ length: Math.ceil(total / 5) }, (_, i) => Math.min(5, total - i * 5));
  return (
    <View aria-hidden style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, flexShrink: 1 }}>
      {grupos.map((cantidad, i) => <Palotes key={i} cantidad={cantidad} />)}
    </View>
  );
}

const TRAZOS = {
  inicio: 'M4 11 12 4l8 7v9H4z',
  clases: 'M4 6h16v14H4zM4 11h16M8 3v5M16 3v5',
  qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h3v3M20 14v6h-6',
  cuota: 'M3 6h18v12H3zM3 10h18',
  avisos: 'M6 17v-7a6 6 0 0 1 12 0v7M3 17h18M10 21h4',
  si: 'm4 13 5 5L20 6',
  no: 'M5 5l14 14M19 5 5 19',
  atencion: 'M12 4v10M12 17v4',
} as const;
export type NombreIcono = keyof typeof TRAZOS;

export function Icono({ nombre, tinta = color.tinta, tamano = 24, grosor = 2 }: { nombre: NombreIcono; tinta?: string; tamano?: number; grosor?: number }) {
  return (
    <Svg width={tamano} height={tamano} viewBox="0 0 24 24" fill="none" stroke={tinta} strokeWidth={grosor} aria-hidden>
      <Path d={TRAZOS[nombre]} />
    </Svg>
  );
}
