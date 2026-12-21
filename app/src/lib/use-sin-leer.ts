import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { api } from './api';
import { useSesion } from './sesion';

const MS = 30_000;

// Cuántos avisos no leyó, para la pestaña. Se actualiza al cambiar de pestaña y cada tanto.
export function useSinLeer(pestana: string) {
  const { token } = useSesion();
  const [sinLeer, setSinLeer] = useState(0);

  useEffect(() => {
    if (!token) return;
    let activo = true;
    const pedir = () => {
      if (AppState.currentState !== 'active') return;
      // Si falla, queda el número que había
      api<{ sinLeer: number }>('/api/socio/avisos/sin-leer', { token }).then((d) => activo && setSinLeer(d.sinLeer)).catch(() => {});
    };
    pedir();
    const reloj = setInterval(pedir, MS);
    return () => {
      activo = false;
      clearInterval(reloj);
    };
  }, [token, pestana]);

  // En la bandeja ya los está viendo
  return pestana === 'avisos' ? 0 : sinLeer;
}
