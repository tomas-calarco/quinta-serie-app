import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Boton, MensajeError, Pantalla, Problema, Titulo } from '@/componentes/ui';
import { api, type Aviso, type DatosAvisos } from '@/lib/api';
import { activarNotificaciones, estadoNotificaciones, type EstadoNotificaciones } from '@/lib/avisos';
import { diaPasado, hora } from '@/lib/fechas';
import { useSesion } from '@/lib/sesion';
import { useConsulta } from '@/lib/use-consulta';
import { color, espacio, radio, tipo } from '@/tema';

const MS_ACTUALIZAR = 30_000;

export default function PantallaAvisos() {
  const { token } = useSesion();
  const { datos, error, reintentar } = useConsulta<DatosAvisos>('/api/socio/avisos', { cadaMs: MS_ACTUALIZAR });

  // Al verlos quedan leídos. En esta visita siguen marcados como nuevos hasta la próxima actualización.
  const ultimoSinLeer = datos?.avisos.find((a) => !a.leido)?.id;
  useEffect(() => {
    if (ultimoSinLeer && token) api('/api/socio/avisos/leidos', { method: 'POST', token, body: { hasta: ultimoSinLeer } }).catch(() => {});
  }, [ultimoSinLeer, token]);

  return (
    <Pantalla>
      <Titulo>Avisos</Titulo>
      {error ? <View style={{ marginTop: espacio[3] }}><Problema mensaje={error} reintentar={reintentar} /></View> : null}
      {!datos && !error ? <Text style={[tipo.cuerpoL, { marginTop: espacio[4] }]}>Cargando…</Text> : null}
      {datos ? (
        <>
          <Notificaciones />
          {datos.avisos.length === 0 ? (
            <Text style={[tipo.cuerpoL, { marginTop: espacio[4] }]}>No tenés avisos. Acá te contamos de tu cuota, tus clases y las novedades del gimnasio.</Text>
          ) : (
            <View style={estilos.lista}>{datos.avisos.map((a) => <Fila key={a.id} aviso={a} hoy={datos.hoy} />)}</View>
          )}
        </>
      ) : null}
    </Pantalla>
  );
}

function Fila({ aviso: a, hoy }: { aviso: Aviso; hoy: string }) {
  return (
    <View style={estilos.fila}>
      <Text style={[tipo.chico, !a.leido && estilos.nuevo]}>{a.leido ? '' : 'Nuevo · '}{diaPasado(a.dia, hoy)}, {hora(a.creadoEn)}</Text>
      <Text role="heading" aria-level={2} style={tipo.fuerte}>{a.titulo}</Text>
      <Text style={tipo.cuerpo}>{a.texto}</Text>
      {a.tipo === 'CUOTA' ? <Boton texto="Ver mi cuota" variante="quieto" onPress={() => router.navigate('/socio/cuota')} /> : null}
      {a.tipo === 'CLASE' ? <Boton texto="Ver clases" variante="quieto" onPress={() => router.navigate('/socio/clases')} /> : null}
    </View>
  );
}

// Solo en la app instalada, y solo mientras no eligió. El permiso del celular se pide recién al tocar el botón.
function Notificaciones() {
  const { token } = useSesion();
  const [estado, setEstado] = useState<EstadoNotificaciones | null>(null);
  const [activando, setActivando] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let activo = true;
    estadoNotificaciones().then((e) => activo && setEstado(e));
    return () => {
      activo = false;
    };
  }, []);

  if (estado === 'bloqueadas') return <Text style={[tipo.chico, { marginTop: espacio[3] }]}>Las notificaciones están apagadas. Podés prenderlas en los ajustes del celular.</Text>;
  if (estado !== 'sin-preguntar' && !error) return null;

  async function activar() {
    if (!token) return;
    setError('');
    setActivando(true);
    try {
      setEstado(await activarNotificaciones(token, true));
    } catch {
      setError('No pudimos activar las notificaciones. Probá de nuevo.');
    }
    setActivando(false);
  }

  return (
    <View style={estilos.activar}>
      <Text style={tipo.cuerpo}>Enterate apenas se libera un lugar o se cancela una clase, aunque la app esté cerrada.</Text>
      {error ? <MensajeError>{error}</MensajeError> : null}
      <Boton texto="Activar notificaciones" textoCargando="Activando…" cargando={activando} onPress={activar} />
    </View>
  );
}

const estilos = StyleSheet.create({
  lista: { marginTop: espacio[4] },
  fila: { gap: espacio[1], paddingVertical: espacio[3], borderTopWidth: 1, borderTopColor: color.borde },
  nuevo: { fontFamily: tipo.fuerte.fontFamily, color: color.azul },
  activar: { gap: espacio[3], marginTop: espacio[4], padding: espacio[3], borderRadius: radio.md, backgroundColor: color.azulSuave },
});
