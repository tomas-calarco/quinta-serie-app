// Textos de fechas, siempre en hora de Argentina aunque el celular esté en otra zona
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MS_DIA = 24 * 60 * 60 * 1000;

const aFecha = (dia: string) => new Date(`${dia}T00:00:00Z`);

// "2026-12-29" → "29 de diciembre"
export const fechaLarga = (dia: string) => `${aFecha(dia).getUTCDate()} de ${MESES[aFecha(dia).getUTCMonth()]}`;
export const nombreDelMes = (dia: string) => MESES[aFecha(dia).getUTCMonth()];

// "Hoy", "Mañana" o "El lunes 21"
export function diaRelativo(dia: string, hoy: string) {
  const faltan = diasEntre(hoy, dia);
  if (faltan === 0) return 'Hoy';
  if (faltan === 1) return 'Mañana';
  return `El ${DIAS[aFecha(dia).getUTCDay()]} ${aFecha(dia).getUTCDate()}`;
}

// "Hoy", "Ayer" o "12 de diciembre"
export function diaPasado(dia: string, hoy: string) {
  const pasaron = diasEntre(dia, hoy);
  return pasaron === 0 ? 'Hoy' : pasaron === 1 ? 'Ayer' : fechaLarga(dia);
}

export const diaCorto = (dia: string) => DIAS[aFecha(dia).getUTCDay()].slice(0, 3);
export const numeroDelDia = (dia: string) => aFecha(dia).getUTCDate();

// Momento exacto (ISO) → "19:00"
export const hora = (iso: string) => new Date(new Date(iso).getTime() - 3 * 60 * 60 * 1000).toISOString().slice(11, 16);

export const diasEntre = (desde: string, hasta: string) => Math.round((aFecha(hasta).getTime() - aFecha(desde).getTime()) / MS_DIA);
