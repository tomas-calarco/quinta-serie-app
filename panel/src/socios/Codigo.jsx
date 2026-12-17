import { useState } from 'react'

// Código de activación. Se muestra una sola vez: el servidor no lo guarda.
export default function Codigo({ codigo, nombre }) {
  const [copiado, setCopiado] = useState('')

  async function copiar() {
    try {
      await navigator.clipboard.writeText(codigo)
      setCopiado('Copiado')
    } catch {
      setCopiado('No se pudo copiar. Anotalo a mano.')
    }
  }

  return (
    <div className="codigo" role="status">
      <p>Código para {nombre}:</p>
      <p className="codigo__letras">{codigo}</p>
      <p>En la app tiene que tocar “Activar mi cuenta”, escribir este código y elegir su contraseña. Sirve una vez y dura 7 días.</p>
      <p><strong>Copialo ahora: después no se puede volver a ver.</strong></p>
      <div className="acciones">
        <button className="boton boton--secundario" onClick={copiar}>Copiar código</button>
        {copiado && <span>{copiado}</span>}
      </div>
    </div>
  )
}
