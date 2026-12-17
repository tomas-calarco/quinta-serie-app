import { Icono } from '../Estado.jsx'
import { aHora } from '../fechas.js'
import { detalleCuota, numeroSocio } from '../textos.js'

const SIN_SOCIO = {
  INVALIDO: 'Este QR no es de Quinta Serie.',
  VENCIDO: 'Este QR ya venció. Pedile que abra Mi QR en la app: una captura no sirve.',
}

function explicar({ motivo, cuota, ultimoIngreso }) {
  if (motivo === 'REPETIDO') return `Ya entró a las ${aHora(ultimoIngreso)}.`
  if (motivo === 'BAJA') return 'Está dado de baja.'
  return `${detalleCuota(cuota)}.`
}

// El bloque grande: se tiene que entender a dos metros
export default function Resultado({ resultado, autorizando, onAutorizar }) {
  if (!resultado) {
    return <div className="resultado resultado--espera"><p>Esperando un QR</p></div>
  }
  const { pasa, motivo, socio, autorizado } = resultado
  const color = !pasa && !autorizado ? 'rojo' : motivo === 'AL_DIA' ? 'verde' : 'amarillo'
  return (
    <div className={`resultado resultado--${color}`}>
      <p className="resultado__veredicto">
        <Icono nombre={color === 'rojo' ? 'no' : color === 'verde' ? 'si' : 'atencion'} tamano={64} grosor={4} />
        {pasa || autorizado ? 'PASA' : 'NO PASA'}
      </p>
      {socio && <p className="resultado__nombre">{socio.nombre} <span>{numeroSocio(socio.numero)} · {socio.plan}</span></p>}
      <p className="resultado__motivo">{autorizado ? `Autorizado por recepción. ${explicar(resultado)}` : socio ? explicar(resultado) : SIN_SOCIO[motivo]}</p>
      {motivo === 'DEBE' && !autorizado && (
        <button className="boton boton--secundario" onClick={onAutorizar} disabled={autorizando}>
          {autorizando ? 'Guardando…' : 'Dejar pasar igual'}
        </button>
      )}
    </div>
  )
}
