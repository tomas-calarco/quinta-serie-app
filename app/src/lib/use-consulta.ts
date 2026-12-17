import { useNavigation } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { api, ErrorApi } from './api';
import { useSesion } from './sesion';

// Pide datos del socio al abrir la pantalla y cada vez que se vuelve a ella.
// Si el servidor dice que la sesión venció, vuelve al login.
// No usa useFocusEffect: al entrar por segunda vez (después de cerrar sesión) no se dispara y la pantalla quedaba en "Cargando…".
export function useConsulta<T>(ruta: string) {
  const { token, salir } = useSesion();
  const navegacion = useNavigation();
  const [datos, setDatos] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [pedido, setPedido] = useState(0);
  const ultimoPedido = useRef(0);

  useEffect(() => {
    if (!token) return;
    let activo = true;
    ultimoPedido.current = Date.now();
    api<T>(ruta, { token })
      .then((d) => {
        if (!activo) return;
        setDatos(d);
        setError('');
      })
      .catch((e) => {
        if (!activo) return;
        if (e instanceof ErrorApi && e.status === 401) salir();
        else setError(e instanceof Error ? e.message : 'Algo salió mal. Probá de nuevo.');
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

  function reintentar() {
    setError('');
    setPedido((n) => n + 1);
  }

  return { datos, error, reintentar };
}
