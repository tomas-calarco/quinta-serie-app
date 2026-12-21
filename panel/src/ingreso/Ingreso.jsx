import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../api.js'
import { Estado } from '../Estado.jsx'
import { aHora } from '../fechas.js'
import BuscarSocio from './BuscarSocio.jsx'
import Escaner from './Escaner.jsx'
import Resultado from './Resultado.jsx'
import { sonar } from './sonido.js'

const MS_ACTUALIZAR = 5000
const MS_MOSTRAR = 15000
// El socio sigue con el celular frente a la cámara: no se lo vuelve a leer enseguida
const MS_MISMO_SOCIO = 15000

const socioDelCodigo = (codigo) => /^QS1\.(\d+)\./.exec(codigo)?.[1] ?? codigo

export default function Ingreso() {
  const [resultado, setResultado] = useState(null)
  const [error, setError] = useState('')
  const [autorizando, setAutorizando] = useState(false)
  const [hoy, setHoy] = useState(null)
  const [errorLista, setErrorLista] = useState('')
  const ocupado = useRef(false)
  const ultimaLectura = useRef({ quien: '', cuando: 0 })

  const actualizar = useCallback(
    () => api('/api/panel/ingresos').then((d) => { setHoy(d); setErrorLista('') }).catch((e) => setErrorLista(e.message)),
    [],
  )

  // La lista se actualiza sola mientras la pestaña está a la vista
  useEffect(() => {
    actualizar()
    const reloj = setInterval(() => { if (!document.hidden) actualizar() }, MS_ACTUALIZAR)
    return () => clearInterval(reloj)
  }, [actualizar])

  // El resultado se borra solo, para no confundirlo con el del siguiente. Si debe, queda hasta que recepción decida.
  useEffect(() => {
    if (!resultado || (resultado.motivo === 'DEBE' && !resultado.autorizado)) return
    const reloj = setTimeout(() => setResultado(null), MS_MOSTRAR)
    return () => clearTimeout(reloj)
  }, [resultado])

  async function registrar(ruta, body) {
    if (ocupado.current) return
    ocupado.current = true
    setError('')
    try {
      const r = await api(ruta, { method: 'POST', body })
      setResultado(r)
      sonar(r.pasa)
      actualizar()
    } catch (e) {
      setResultado(null)
      setError(e.message)
      sonar(false)
    } finally {
      ocupado.current = false
    }
  }

  function alLeer(codigo) {
    const quien = socioDelCodigo(codigo)
    const { quien: anterior, cuando } = ultimaLectura.current
    if (ocupado.current || (quien === anterior && Date.now() - cuando < MS_MISMO_SOCIO)) return
    ultimaLectura.current = { quien, cuando: Date.now() }
    registrar('/api/panel/ingresos/qr', { codigo })
  }

  async function autorizar() {
    const { ingresoId } = resultado
    setError('')
    setAutorizando(true)
    try {
      await api(`/api/panel/ingresos/${ingresoId}/autorizar`, { method: 'POST' })
      // Si mientras tanto se leyó otro QR, no se pisa
      setResultado((r) => (r?.ingresoId === ingresoId ? { ...r, autorizado: true } : r))
      actualizar()
    } catch (e) {
      setError(e.message)
    } finally {
      setAutorizando(false)
    }
  }

  return (
    <div className="ingreso">
      <div className="ingreso__puerta">
        <div role="status"><Resultado resultado={resultado} autorizando={autorizando} onAutorizar={autorizar} /></div>
        {error && <p className="error" role="alert">{error}</p>}
        <Escaner onCodigo={alLeer} />
        <BuscarSocio onElegir={(s) => registrar('/api/panel/ingresos/manual', { socioId: s.id })} />
      </div>
      <section className="ingreso__hoy" aria-labelledby="titulo-hoy">
        <h2 id="titulo-hoy">Hoy {hoy && <span className="chico">{hoy.entraron === 1 ? '1 ingreso' : `${hoy.entraron} ingresos`}</span>}</h2>
        {errorLista && <p className="error" role="alert">{errorLista}</p>}
        {!hoy && !errorLista && <p>Cargando…</p>}
        {hoy?.ingresos.length === 0 && <p>Todavía no entró nadie hoy.</p>}
        <ul className="filas">
          {hoy?.ingresos.map((i) => (
            <li key={i.id} className="fila-ingreso">
              <time dateTime={i.fecha}>{aHora(i.fecha)}</time>
              <span>
                <a className="enlace" href={`#socios/${i.socio.id}`}>{i.socio.nombre}</a>
                <span className="chico">{notaDe(i)}</span>
              </span>
              <Estado estado={i.estadoCuota} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

function notaDe(i) {
  if (!i.permitido) return 'No pasó'
  if (i.autorizadoPor) return `Autorizado por ${i.autorizadoPor}`
  return { QR: 'Con QR', MANUAL: 'Cargado a mano', DEMO: 'Simulado desde la app' }[i.medio]
}
