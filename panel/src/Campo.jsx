import { useId } from 'react'

// Campo con etiqueta y, si hace falta, el error pegado abajo
export default function Campo({ etiqueta, error, ayuda, as: Control = 'input', children, ...props }) {
  const id = useId()
  const describe = [error && `${id}-error`, ayuda && `${id}-ayuda`].filter(Boolean).join(' ') || undefined
  return (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      <Control id={id} aria-invalid={Boolean(error)} aria-describedby={describe} {...props}>{children}</Control>
      {ayuda && <p id={`${id}-ayuda`} className="chico">{ayuda}</p>}
      {error && <p id={`${id}-error`} className="error" role="alert">{error}</p>}
    </div>
  )
}
