import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { Estado } from '../Estado.jsx'
import { aDiaDelMes, aDiaYHora } from '../fechas.js'
import { detalleCuota, estadoDe, numeroSocio } from '../textos.js'
import Codigo from './Codigo.jsx'
import Formulario from './Formulario.jsx'

export default function Ficha({ id }) {
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')
  const [editando, setEditando] = useState(false)
  const [confirmarBaja, setConfirmarBaja] = useState(false)
  const [codigo, setCodigo] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const ruta = `/api/panel/socios/${encodeURIComponent(id)}`

  useEffect(() => {
    api(ruta).then(setDatos).catch((e) => setError(e.message))
  }, [ruta])

  const cambiar = async (body) => {
    const { socio } = await api(ruta, { method: 'PATCH', body })
    setDatos((d) => ({ ...d, socio }))
  }

  // Para los botones: muestra el error en la ficha y no deja tocar dos veces
  async function hacer(accion) {
    setError('')
    setOcupado(true)
    try {
      await accion()
    } catch (e) {
      setError(e.message)
    } finally {
      setOcupado(false)
    }
  }

  const darDeBaja = () => hacer(async () => {
    await cambiar({ activo: false })
    setConfirmarBaja(false)
    setCodigo('')
  })
  const pedirCodigo = () => hacer(async () => {
    const r = await api(`${ruta}/codigo`, { method: 'POST' })
    setCodigo(r.codigo)
  })

  const volver = <a href="#socios">Volver a la lista</a>
  if (!datos) return <div className="bloque">{volver}{error ? <p className="error" role="alert">{error}</p> : <p>Cargando…</p>}</div>

  const { socio, ingresos } = datos
  const { cuenta } = socio

  if (editando) {
    return (
      <div className="bloque">
        <h2>Editar a {socio.nombre}</h2>
        <Formulario
          inicial={{ nombre: socio.nombre, email: socio.email, planId: String(socio.plan.id) }}
          texto="Guardar cambios"
          textoGuardando="Guardando…"
          guardar={async (d) => { await cambiar(d); setEditando(false) }}
          onCancelar={() => setEditando(false)}
        />
      </div>
    )
  }

  return (
    <div className="bloque">
      {volver}
      <h2>{socio.nombre}</h2>
      <div><Estado estado={estadoDe(socio)} /></div>
      <dl className="datos">
        <div><dt>Número</dt><dd>{numeroSocio(socio.numero)}</dd></div>
        <div><dt>Plan</dt><dd>{socio.plan.nombre}</dd></div>
        <div><dt>Cuota</dt><dd>{detalleCuota(socio.cuota)}</dd></div>
        <div><dt>Email</dt><dd>{socio.email}</dd></div>
        <div><dt>App</dt><dd>{estadoCuenta(cuenta)}</dd></div>
      </dl>

      {error && <p className="error" role="alert">{error}</p>}
      {codigo && <Codigo codigo={codigo} nombre={socio.nombre} />}

      {cuenta.demo && <p className="chico">Es una cuenta de prueba compartida: no se puede editar. Para probar, usá otro socio o creá uno nuevo.</p>}
      {!cuenta.demo && confirmarBaja && (
        <div className="confirmar">
          <p>{socio.nombre} no va a poder entrar al gimnasio ni usar la app. Sus datos quedan guardados y lo podés reactivar.</p>
          <div className="acciones">
            <button className="boton" disabled={ocupado} onClick={darDeBaja}>Dar de baja</button>
            <button className="boton boton--quieto" onClick={() => setConfirmarBaja(false)}>Cancelar</button>
          </div>
        </div>
      )}
      {!cuenta.demo && !confirmarBaja && (
        <div className="acciones">
          <button className="boton boton--secundario" onClick={() => setEditando(true)}>Editar</button>
          {socio.activo
            ? <>
                <button className="boton boton--secundario" disabled={ocupado} onClick={pedirCodigo}>{cuenta.activada ? 'Código para cambiar la contraseña' : 'Nuevo código de activación'}</button>
                <button className="boton boton--quieto" onClick={() => setConfirmarBaja(true)}>Dar de baja</button>
              </>
            : <button className="boton boton--secundario" disabled={ocupado} onClick={() => hacer(() => cambiar({ activo: true }))}>Reactivar</button>}
        </div>
      )}

      <section aria-labelledby="titulo-ingresos">
        <h3 id="titulo-ingresos">Últimos ingresos</h3>
        {ingresos.length === 0 && <p>Todavía no vino.</p>}
        <ul className="filas">
          {ingresos.map((i) => (
            <li key={i.id} className="fila-buscar">
              <span>{aDiaYHora(i.fecha)} <span className="chico">{!i.permitido ? 'No pasó' : i.autorizadoPor ? `Autorizado por ${i.autorizadoPor}` : ''}</span></span>
              <Estado estado={i.estadoCuota} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

function estadoCuenta({ activada, codigoVenceEl }) {
  if (activada) return 'Cuenta activada'
  if (codigoVenceEl && new Date(codigoVenceEl) > new Date()) return `Falta activar. El código vence el ${aDiaDelMes(codigoVenceEl)}`
  return 'Falta activar. Necesita un código nuevo'
}
