import { useEffect, useRef, useState } from 'react'
import { prepararSonido } from './sonido.js'

const MENSAJES = {
  sinCamara: 'No encontramos una cámara en este equipo. Podés buscar al socio por nombre o número.',
  sinPermiso: 'La cámara está bloqueada. Habilitala en el candado de la barra de direcciones, o buscá al socio por nombre.',
  otro: 'No pudimos prender la cámara. Fijate que no la esté usando otro programa.',
}

// Cámara que lee los QR. Avisa cada código leído con onCodigo.
export default function Escaner({ onCodigo }) {
  const video = useRef(null)
  const avisar = useRef(onCodigo)
  const [prendida, setPrendida] = useState(false)
  const [preparando, setPreparando] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { avisar.current = onCodigo }, [onCodigo])

  useEffect(() => {
    if (!prendida) return
    let escaner
    let activo = true
    ;(async () => {
      try {
        // Se baja recién ahora: quien no usa la cámara no carga el lector
        const { default: QrScanner } = await import('qr-scanner')
        if (!activo) return
        if (!(await QrScanner.hasCamera())) throw new Error('sinCamara')
        if (!activo) return
        // "user" es la cámara que mira al socio: la de la notebook o la de adelante de una tablet
        escaner = new QrScanner(video.current, (r) => avisar.current(r.data), {
          preferredCamera: 'user', maxScansPerSecond: 8, returnDetailedScanResult: true, onDecodeError: () => {},
        })
        await escaner.start()
      } catch (e) {
        if (!activo) return
        // El lector no siempre dice por qué falló: se le pregunta al navegador por el permiso
        const permiso = await navigator.permissions?.query({ name: 'camera' }).catch(() => null)
        if (!activo) return
        setError(e.message === 'sinCamara' ? MENSAJES.sinCamara : permiso?.state === 'denied' ? MENSAJES.sinPermiso : MENSAJES.otro)
        setPrendida(false)
      } finally {
        if (activo) setPreparando(false)
      }
    })()
    return () => {
      activo = false
      escaner?.destroy()
    }
  }, [prendida])

  function prender() {
    prepararSonido()
    setError('')
    setPreparando(true)
    setPrendida(true)
  }

  function apagar() {
    setPreparando(false)
    setPrendida(false)
  }

  return (
    <div className="escaner">
      <div className="escaner__marco" hidden={!prendida}>
        <video ref={video} muted playsInline aria-label="Imagen de la cámara" />
        {preparando && <p className="escaner__aviso">Prendiendo la cámara…</p>}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {prendida
        ? <button className="boton boton--secundario" onClick={apagar}>Apagar la cámara</button>
        : <button className="boton" onClick={prender}>Prender la cámara</button>}
    </div>
  )
}
