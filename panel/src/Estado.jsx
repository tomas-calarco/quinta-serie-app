// Íconos propios, trazo de 2 a 4px y puntas rectas
const DIBUJOS = {
  si: <path d="M4 12.5 9.5 18 20 7" />,
  no: <path d="M6 6l12 12M18 6 6 18" />,
  atencion: <path d="M12 4v10M12 17v3" />,
}

export function Icono({ nombre, tamano = 18, grosor = 3 }) {
  return (
    <svg width={tamano} height={tamano} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={grosor} aria-hidden="true">
      {DIBUJOS[nombre]}
    </svg>
  )
}

const ESTADOS = {
  AL_DIA: { texto: 'Al día', icono: 'si', clase: 'verde' },
  GRACIA: { texto: 'En gracia', icono: 'atencion', clase: 'amarillo' },
  DEBE: { texto: 'Debe', icono: 'no', clase: 'rojo' },
  BAJA: { texto: 'De baja', clase: 'neutro' },
}

// El estado nunca depende solo del color: lleva ícono y palabra
export function Estado({ estado }) {
  const e = ESTADOS[estado]
  return <span className={`estado estado--${e.clase}`}>{e.icono && <Icono nombre={e.icono} />}{e.texto}</span>
}
