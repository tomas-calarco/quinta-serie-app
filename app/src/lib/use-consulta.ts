import { AppState } from 'react-native';
import { useNavigation } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { api, ErrorApi } from './api';
import { useSesion } from './sesion';

// Pide datos del socio al abrir la pantalla y cada vez que se vuelve a ella.
// Si el servidor dice que la sesión venció, vuelve al login.
// No usa useFocusEffect: al entrar por segunda vez (después de cerrar sesión) no se dispara y la pantalla quedaba en "Cargando…".
// Con cadaMs, además se actualiza sola mientras la pantalla está a la vista. Puede depender de los datos (0 es no actualizar).
type Opciones<T> = { cadaMs?: number | ((datos: T | null) => number) };

export function useConsulta<T>(ruta: string, { cadaMs: intervalo = 0 }: Opciones<T> = {}) {
  const { token, salir } = useSesion();
  const navegacion = useNavigation();
  const [datos, setDatos] = useState<T | null>(null);
  // Cuándo llegaron los datos, según el reloj del celular
  const [recibidoEn, setRecibidoEn] = useState(0);
  const [error, setError] = useState('');
  const [pedido, setPedido] = useState(0);
  const cadaMs = typeof intervalo === 'function' ? intervalo(datos) : intervalo;
  const ultimoPedido = useRef(0);
  const enCurso = useRef<object | null>(null);

  useEffect(() => {
    if (!token) return;
    let activo = true;
    const turno = {};
    enCurso.current = turno;
    ultimoPedido.current = Date.now();
    api<T>(ruta, { token })
      .then((d) => {
        if (!activo) return;
        setDatos(d);
        setRecibidoEn(Date.now());
        setError('');
      })
      .catch((e) => {
        if (!activo) return;
        if (e instanceof ErrorApi && e.status === 401) salir();
        else setError(e instanceof Error ? e.message : 'Algo salió mal. Probá de nuevo.');
      })
      .finally(() => {
        if (enCurso.current === turno) enCurso.current = null;
      });
    return () => {
      activo = false;
    };
  }, [ruta, token, salir, pedido]);

  // Al volver a la pestaña se actualiza (menos en la primera apertura, que ya lo pidió recién)
  useEffect(
    () => navegacion.addListener('focus', () => {
      if (Date.now() - ultimoPedido.current > 1000) setPedido((n) => n + 1);
    }),
    [navegacion],
  );

  useEffect(() => {
    if (!cadaMs) return;
    const reloj = setInterval(() => {
      // Con mala señal no se corta el pedido anterior para empezar otro
      if (!enCurso.current && navegacion.isFocused() && AppState.currentState === 'active') setPedido((n) => n + 1);
    }, cadaMs);
    return () => clearInterval(reloj);
  }, [cadaMs, navegacion]);

  function reintentar() {
    setError('');
    setPedido((n) => n + 1);
  }

  return { datos, recibidoEn, error, reintentar };
}
