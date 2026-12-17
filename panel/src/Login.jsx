import { useState } from 'react'
import { api, sesion } from './api.js'
import Palotes from './Palotes.jsx'

// Cuenta demo pública (también está en el README). No es un secreto.
const DEMO = { email: 'recepcion@quinta-serie.test', password: 'demo1234' }

export default function Login({ onEntrar }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function entrar(datos) {
    setError('')
    if (!datos.email.trim() || !datos.password) {
      setError('Completá el email y la contraseña.')
      return
    }
    setEnviando(true)
    try {
      const { token, usuario } = await api('/api/auth/login', { method: 'POST', body: datos })
      if (usuario.rol !== 'RECEPCION') {
        setError('Esta cuenta es de un socio. Los socios entran desde la app.')
        return
      }
      sesion.guardar(token)
      onEntrar(usuario)
    } catch (err) {
      setError(err.message)
    } finally {
      setEnviando(false)
    }
  }

  function usarDemo() {
    setEmail(DEMO.email)
    setPassword(DEMO.password)
    entrar(DEMO)
  }

  const conError = { 'aria-invalid': Boolean(error), 'aria-describedby': error ? 'login-error' : undefined }

  return (
    <main className="login">
      <Palotes alto={56} />
      <h1>Quinta Serie</h1>
      <p className="login__rol">Panel de recepción</p>
      <form className="login__form" onSubmit={(e) => { e.preventDefault(); entrar({ email, password }) }} noValidate>
        <label className="campo">
          <span>Email</span>
          <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} {...conError} required />
        </label>
        <label className="campo">
          <span>Contraseña</span>
          <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} {...conError} required />
        </label>
        {error && <p id="login-error" className="error" role="alert">{error}</p>}
        <button className="boton" type="submit" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
      </form>
      <div className="login__demo">
        <button className="boton boton--secundario" type="button" onClick={usarDemo} disabled={enviando}>Entrar con la cuenta demo</button>
        <p className="chico">Es una demo compartida: no cargues datos reales. Todo se reinicia cada noche.</p>
      </div>
    </main>
  )
}
