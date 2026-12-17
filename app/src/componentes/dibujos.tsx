import { useEffect, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { color } from '@/tema';

// Grupo de palotes: de 1 a 4 rayas, y la quinta (azul) las cruza. Con 5 es el logo.
// "avance" (de 0 a 1) es cuánto se dibujó de la última raya.
export function Palotes({ cantidad = 5, alto = 40, avance = 1 }: { cantidad?: number; alto?: number; avance?: number }) {
  const trazos = [7, 17, 27, 37].map((x) => ({ d: `M${x} 3v34`, largo: 34, tinta: color.tinta as string }));
  trazos.push({ d: 'M1 31 43 9', largo: 47.5, tinta: color.azul });
  return (
    <Svg width={alto * 1.1} height={alto} viewBox="0 0 44 40" fill="none" strokeWidth={5} aria-hidden>
      {trazos.slice(0, cantidad).map(({ d, largo, tinta }, i) => {
        const aMedias = i === cantidad - 1 && avance < 1;
        return <Path key={d} d={d} stroke={tinta} strokeDasharray={aMedias ? [largo * avance, largo] : undefined} />;
      })}
    </Svg>
  );
}

const MS_DIBUJO = 300;

// Va de 0 a 1 mientras se dibuja la raya. Con movimiento reducido aparece entera.
function useDibujo(activo: boolean) {
  const [avance, setAvance] = useState(activo ? 0 : 1);
  useEffect(() => {
    if (!activo) return;
    let cuadro = 0;
    let vigente = true;
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((reducido) => {
      if (!vigente) return;
      const inicio = Date.now();
      const paso = () => {
        const a = reducido ? 1 : Math.min(1, (Date.now() - inicio) / MS_DIBUJO);
        setAvance(a);
        if (a < 1) cuadro = requestAnimationFrame(paso);
      };
      paso();
    });
    return () => {
      vigente = false;
      cancelAnimationFrame(cuadro);
    };
  }, [activo]);
  return avance;
}

// Cuenta de a cinco: 13 son dos grupos completos y uno de tres
export function Cuenta({ total, dibujarUltimo = false }: { total: number; dibujarUltimo?: boolean }) {
  const avance = useDibujo(dibujarUltimo);
  const grupos = Array.from({ length: Math.ceil(total / 5) }, (_, i) => Math.min(5, total - i * 5));
  return (
    <View aria-hidden style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, flexShrink: 1 }}>
      {grupos.map((cantidad, i) => <Palotes key={i} cantidad={cantidad} avance={i === grupos.length - 1 ? avance : 1} />)}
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
