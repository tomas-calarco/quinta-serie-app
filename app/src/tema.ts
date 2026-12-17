// Tokens de DESIGN.md (raíz del repo). Las pantallas usan estos nombres, nunca valores sueltos.
export const color = {
  papel: '#F6F7F9',
  blanco: '#FFFFFF',
  tinta: '#0E1116',
  gris: '#555C68',
  borde: '#D9DDE3',
  bordeControl: '#7C8490',
  azul: '#1F3DFF',
  azulOscuro: '#162CC2',
  azulSuave: '#E7EBFF',
  verdeSuave: '#DDF6E7',
  verdeTexto: '#0B6336',
  amarilloSuave: '#FFF1C7',
  amarilloTexto: '#6E4A00',
  rojo: '#C81E1E',
  rojoSuave: '#FDE3E3',
  rojoTexto: '#A81616',
} as const;

export const fuente = {
  condensada: 'BarlowCondensed_800ExtraBold',
  texto: 'Barlow_400Regular',
  textoMedio: 'Barlow_500Medium',
  textoBold: 'Barlow_700Bold',
} as const;

export const tipo = {
  cifra: { fontFamily: fuente.condensada, fontSize: 88, lineHeight: 88, color: color.tinta },
  titulo: { fontFamily: fuente.condensada, fontSize: 40, lineHeight: 44, color: color.tinta },
  subtitulo: { fontFamily: fuente.condensada, fontSize: 26, lineHeight: 30, color: color.tinta },
  cuerpoL: { fontFamily: fuente.texto, fontSize: 18, lineHeight: 26, color: color.tinta },
  cuerpo: { fontFamily: fuente.texto, fontSize: 16, lineHeight: 24, color: color.tinta },
  fuerte: { fontFamily: fuente.textoBold, fontSize: 16, lineHeight: 24, color: color.tinta },
  chico: { fontFamily: fuente.texto, fontSize: 14, lineHeight: 20, color: color.gris },
} as const;

export const espacio = { 1: 4, 2: 8, 3: 16, 4: 24, 5: 32, 6: 48, 7: 64 } as const;
export const radio = { sm: 4, md: 10, lg: 20 } as const;
export const MARGEN = 20;
export const ANCHO_MAXIMO_WEB = 480;
