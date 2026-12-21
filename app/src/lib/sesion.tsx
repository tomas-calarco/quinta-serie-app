import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { almacen } from './almacen';
import { api, ErrorApi, type Usuario } from './api';
import { desactivarNotificaciones } from './avisos';

const CLAVE = 'qs-token';

type Sesion = {
  usuario: Usuario | null;
  token: string | null;
  cargando: boolean;
  // Hay una sesión guardada, pero no se pudo confirmar con el servidor
  errorConexion: string;
  reintentar: () => void;
  entrar: (email: string, password: string) => Promise<void>;
  // Crea la contraseña con el código de recepción y deja la sesión abierta
  activar: (codigo: string, password: string) => Promise<void>;
  salir: () => Promise<void>;
};

const SesionContexto = createContext<Sesion | null>(null);

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [errorConexion, setErrorConexion] = useState('');
  const [intento, setIntento] = useState(0);

  // Al abrir la app, si hay un token guardado, el servidor confirma quién es.
  // Solo se borra si el servidor lo rechaza: un corte de internet no cierra la sesión.
  useEffect(() => {
    (async () => {
      try {
        const guardado = await almacen.leer(CLAVE);
        if (!guardado) return;
        const { usuario } = await api<{ usuario: Usuario }>('/api/auth/yo', { token: guardado });
        if (usuario.rol !== 'SOCIO') {
          await almacen.borrar(CLAVE);
          return;
        }
        setToken(guardado);
        setUsuario(usuario);
      } catch (error) {
        if (error instanceof ErrorApi && error.status !== 401) setErrorConexion(error.message);
        else await almacen.borrar(CLAVE).catch(() => {});
      } finally {
        setCargando(false);
      }
    })();
  }, [intento]);

  function reintentar() {
    setErrorConexion('');
    setCargando(true);
    setIntento((n) => n + 1);
  }

  async function abrirSesion(ruta: string, body: object) {
    const datos = await api<{ token: string; usuario: Usuario }>(ruta, { method: 'POST', body });
    if (datos.usuario.rol !== 'SOCIO') throw new Error('La cuenta de recepción entra desde el panel web, no desde la app.');
    await almacen.guardar(CLAVE, datos.token);
    setToken(datos.token);
    setUsuario(datos.usuario);
  }
  const entrar = (email: string, password: string) => abrirSesion('/api/auth/login', { email, password });
  const activar = (codigo: string, password: string) => abrirSesion('/api/auth/activar', { codigo, password });

  const salir = useCallback(async () => {
    // Sin esperar la respuesta: con mala señal la sesión se cierra igual
    if (token) desactivarNotificaciones(token);
    await almacen.borrar(CLAVE);
    setToken(null);
    setUsuario(null);
  }, [token]);

  return (
    <SesionContexto.Provider value={{ usuario, token, cargando, errorConexion, reintentar, entrar, activar, salir }}>
      {children}
    </SesionContexto.Provider>
  );
}

export function useSesion() {
  const sesion = useContext(SesionContexto);
  if (!sesion) throw new Error('useSesion tiene que usarse dentro de ProveedorSesion');
  return sesion;
}
