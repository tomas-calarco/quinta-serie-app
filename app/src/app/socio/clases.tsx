import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import LugarOfrecido from '@/componentes/lugar-ofrecido';
import { Boton, MensajeError, Pantalla, Problema, Titulo, foco } from '@/componentes/ui';
import { api, type Clase, type DatosClases } from '@/lib/api';
import { diaCorto, diaRelativo, hora, numeroDelDia } from '@/lib/fechas';
import { useSesion } from '@/lib/sesion';
import { useConsulta } from '@/lib/use-consulta';
import { color, espacio, radio, tipo } from '@/tema';

// En lista de espera se actualiza sola, para enterarse apenas se libera un lugar
const MS_ESPERANDO = 15_000;

type Simulacion = { antes: 'SE_LIBERO' | 'NO_CONFIRMO' | 'SE_TE_PASO'; ahora: 'TE_TOCA' | 'PARA_TODOS' | 'LE_TOCA_A_OTRO' };
const ANTES = { SE_LIBERO: 'Alguien canceló y se liberó un lugar.', NO_CONFIRMO: 'Pasaron los 30 minutos y esa persona no confirmó.', SE_TE_PASO: 'Pasaron los 30 minutos sin que confirmes y saliste de la lista.' };
const AHORA = { TE_TOCA: 'Ahora te toca a vos.', PARA_TODOS: 'Falta poco para la clase: es de quien lo tome primero.', LE_TOCA_A_OTRO: 'Le toca a otra persona, que tiene 30 minutos para confirmar.' };

const lugares = (n: number) => (n === 1 ? '1 lugar' : `${n} lugares`);

function estado(c: Clase) {
  if (c.cancelada) return 'Cancelada';
  if (c.mia === 'CONFIRMADA') return 'Reservada';
  if (c.mia === 'OFRECIDA') return 'Confirmá tu lugar';
  if (c.mia === 'EN_ESPERA') return c.lugares ? 'Se liberó un lugar' : `En espera, puesto ${c.puesto}`;
  if (c.lugares) return lugares(c.lugares);
  return c.enEspera ? `Completa, ${c.enEspera} en espera` : 'Completa';
}

export default function PantallaClases() {
  const { datos, error, reintentar } = useConsulta<DatosClases>('/api/socio/clases', {
    cadaMs: (d) => (d?.ofertas.length || d?.clases.some((c) => c.mia === 'EN_ESPERA') ? MS_ESPERANDO : 0),
  });
  const [elegido, setElegido] = useState('');
  const [abierta, setAbierta] = useState(0);

  if (!datos) {
    return (
      <Pantalla>
        <Titulo>Clases</Titulo>
        <View style={{ marginTop: espacio[4] }}>
          {error ? <Problema mensaje={error} reintentar={reintentar} /> : <Text style={tipo.cuerpoL}>Cargando…</Text>}
        </View>
      </Pantalla>
    );
  }

  const { hoy, dias, ofertas, motivo, clases } = datos;
  // Arranca en el primer día que tenga clases
  const dia = dias.includes(elegido) ? elegido : (clases[0]?.dia ?? hoy);
  const delDia = clases.filter((c) => c.dia === dia);

  return (
    <Pantalla>
      <Titulo>Clases</Titulo>
      {error ? <View style={{ marginTop: espacio[3] }}><Problema mensaje={error} reintentar={reintentar} /></View> : null}
      {ofertas.map((c) => <LugarOfrecido key={c.id} clase={c} hoy={hoy} alCambiar={reintentar} />)}

      {motivo ? (
        <View style={{ gap: espacio[2], marginTop: espacio[4] }}>
          <Text style={tipo.cuerpoL}>{motivo === 'PLAN' ? 'Tu plan no incluye clases. Para reservar, cambiá de plan.' : 'Tu cuota está vencida. Pagala para volver a reservar.'}</Text>
          <Boton texto={motivo === 'PLAN' ? 'Ver planes' : 'Ver mi cuota'} onPress={() => router.navigate('/socio/cuota')} />
        </View>
      ) : null}

      <View role="tablist" aria-label="Día" style={estilos.dias}>
        {dias.map((d) => {
          const conReserva = clases.some((c) => c.dia === d && c.mia && !c.cancelada);
          const activo = d === dia;
          return (
            <Pressable
              key={d}
              role="tab"
              aria-selected={activo}
              aria-label={diaRelativo(d, hoy) + (conReserva ? ', con reserva' : '')}
              onPress={() => { setElegido(d); setAbierta(0); }}
              style={({ focused }: { pressed: boolean; focused?: boolean }) => [estilos.dia, activo && estilos.diaActivo, focused && foco]}
            >
              <Text style={[tipo.chico, activo && estilos.enAzul]}>{diaCorto(d)}</Text>
              <Text style={[tipo.subtitulo, activo && estilos.enAzul]}>{numeroDelDia(d)}</Text>
              <View style={[estilos.marca, conReserva && { backgroundColor: activo ? color.blanco : color.azul }]} />
            </Pressable>
          );
        })}
      </View>

      <Text role="heading" aria-level={2} style={[tipo.fuerte, { marginTop: espacio[4], marginBottom: espacio[2] }]}>{diaRelativo(dia, hoy)}</Text>
      {delDia.length === 0 ? <Text style={tipo.cuerpo}>{dia === hoy ? 'No quedan clases por hoy.' : 'No hay clases este día.'}</Text> : null}
      <View>
        {delDia.map((c) => (
          <Fila key={c.id} clase={c} esDemo={datos.esDemo} abierta={abierta === c.id} alTocar={() => setAbierta(abierta === c.id ? 0 : c.id)} alCambiar={reintentar} />
        ))}
      </View>
    </Pantalla>
  );
}

type FilaProps = { clase: DatosClases['clases'][number]; esDemo: boolean; abierta: boolean; alTocar: () => void; alCambiar: () => void };

// Una clase. Al tocarla se abre lo que se puede hacer con ella.
function Fila({ clase: c, esDemo, abierta, alTocar, alCambiar }: FilaProps) {
  const { token } = useSesion();
  const [ocupado, setOcupado] = useState('');
  const [error, setError] = useState('');
  const [simulado, setSimulado] = useState<Simulacion | null>(null);
  const ruta = `/api/socio/clases/${c.id}`;

  async function hacer(boton: string, accion: () => Promise<unknown>) {
    setError('');
    setSimulado(null);
    setOcupado(boton);
    try {
      await accion();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Algo salió mal. Probá de nuevo.');
    }
    // También con error: si el lugar se ocupó recién, se ve cómo quedó
    alCambiar();
    setOcupado('');
  }
  const reservar = (espera = false) => hacer('reservar', () => api(ruta + '/reserva', { method: 'POST', token, body: { espera } }));
  const soltar = () => hacer('soltar', () => api(ruta + '/reserva', { method: 'DELETE', token }));
  const simular = () => hacer('simular', async () => setSimulado(await api<Simulacion>(ruta + '/simular-espera', { method: 'POST', token, body: {} })));

  const ultimaHora = !c.sePuedeCancelar ? <Text style={tipo.cuerpo}>Faltan menos de 2 horas: después no se puede cancelar.</Text> : null;
  const enLista = c.mia === 'EN_ESPERA' || c.mia === 'OFRECIDA';
  const resaltado = c.mia && !c.cancelada;

  function contenido() {
    if (c.cancelada) return <Text style={tipo.cuerpo}>El gimnasio canceló esta clase.</Text>;
    if (c.mia === 'CONFIRMADA') {
      return c.sePuedeCancelar ? (
        <>
          <Text style={tipo.cuerpo}>Tenés tu lugar. Podés cancelar hasta 2 horas antes.</Text>
          <Boton texto="Cancelar reserva" variante="secundario" textoCargando="Cancelando…" cargando={ocupado === 'soltar'} deshabilitado={Boolean(ocupado)} onPress={soltar} />
        </>
      ) : <Text style={tipo.cuerpo}>Tenés tu lugar. Ya no se puede cancelar desde la app: si no venís, avisá en recepción.</Text>;
    }
    if (c.mia === 'OFRECIDA') return <Text style={tipo.cuerpo}>Hay un lugar guardado para vos. Confirmalo arriba.</Text>;
    if (c.mia === 'EN_ESPERA') {
      return (
        <>
          {c.motivo ? <Text style={tipo.cuerpo}>{c.motivo === 'DEBE' ? 'Tu cuota está vencida. Conservás el puesto, pero para recibir un lugar tenés que estar al día.' : 'Con tu plan no podés recibir un lugar en esta clase.'}</Text> : c.lugares ? (
            <>
              <Text style={tipo.cuerpo}>Falta poco para la clase, así que el lugar es de quien lo tome primero.</Text>
              {ultimaHora}
              <Boton texto="Tomar el lugar" textoCargando="Reservando…" cargando={ocupado === 'reservar'} deshabilitado={Boolean(ocupado)} onPress={() => reservar()} />
            </>
          ) : <Text style={tipo.cuerpo}>Si se libera un lugar y te toca, te avisamos y te lo guardamos 30 minutos para que lo confirmes. De 22 a 8 el tiempo no corre.</Text>}
          <Boton texto="Salir de la lista" variante="quieto" deshabilitado={Boolean(ocupado)} onPress={soltar} />
        </>
      );
    }
    if (c.motivo) {
      return <Text style={tipo.cuerpo}>{c.motivo === 'PLAN_SIGUIENTE' ? 'Para esa fecha ya vas a tener otro plan, que no incluye clases.' : c.motivo === 'PLAN' ? 'Tu plan no incluye clases.' : 'Vas a poder reservar cuando estés al día.'}</Text>;
    }
    if (c.lugares) {
      return (
        <>
          {ultimaHora}
          <Boton texto="Reservar" textoCargando="Reservando…" cargando={ocupado === 'reservar'} deshabilitado={Boolean(ocupado)} onPress={() => reservar()} />
        </>
      );
    }
    return (
      <>
        <Text style={tipo.cuerpo}>Está completa. Si se libera un lugar, se le ofrece a la lista de espera en orden.</Text>
        <Boton texto="Anotarme en la lista de espera" textoCargando="Anotando…" cargando={ocupado === 'reservar'} deshabilitado={Boolean(ocupado)} onPress={() => reservar(true)} />
      </>
    );
  }

  return (
    <View style={estilos.clase}>
      <Pressable
        role="button"
        aria-expanded={abierta}
        onPress={alTocar}
        style={({ focused }: { pressed: boolean; focused?: boolean }) => [estilos.fila, focused && foco]}
      >
        <Text style={[tipo.subtitulo, estilos.hora, c.cancelada && estilos.tachada]}>{hora(c.inicio)}</Text>
        <View style={{ flex: 1 }}>
          <Text style={tipo.fuerte}>{c.actividad}</Text>
          <Text style={tipo.chico}>{c.profe}</Text>
        </View>
        <Text style={[tipo.cuerpo, estilos.estado, resaltado ? estilos.mia : null, !resaltado && (c.cancelada || !c.lugares) ? { color: color.gris } : null]}>{estado(c)}</Text>
      </Pressable>
      {abierta ? (
        <View style={estilos.detalle}>
          {contenido()}
          {error ? <MensajeError>{error}</MensajeError> : null}
          {simulado && (enLista || simulado.antes === 'SE_TE_PASO') ? <Text style={tipo.fuerte} role="status">{ANTES[simulado.antes]} {simulado.antes === 'SE_TE_PASO' ? '' : AHORA[simulado.ahora]}</Text> : null}
          {esDemo && enLista && !c.cancelada && !(c.mia === 'EN_ESPERA' && c.lugares) ? (
            <View style={{ gap: espacio[1] }}>
              <Boton texto="Simular avance de la lista" variante="secundario" textoCargando="Simulando…" cargando={ocupado === 'simular'} deshabilitado={Boolean(ocupado)} onPress={simular} />
              <Text style={tipo.chico}>Es una demo: hace de cuenta que alguien cancela o que pasan los 30 minutos.</Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  dias: { flexDirection: 'row', gap: espacio[1], marginTop: espacio[4] },
  dia: { flex: 1, alignItems: 'center', minHeight: 72, paddingVertical: espacio[2], borderRadius: radio.md, borderWidth: 1, borderColor: color.borde, backgroundColor: color.blanco },
  diaActivo: { backgroundColor: color.azul, borderColor: color.azul },
  enAzul: { color: color.blanco },
  marca: { width: 16, height: 3, marginTop: 2 },
  clase: { borderTopWidth: 1, borderTopColor: color.borde },
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio[3], minHeight: 72, paddingVertical: espacio[2] },
  hora: { width: 60 },
  tachada: { color: color.gris, textDecorationLine: 'line-through' },
  estado: { maxWidth: 130, textAlign: 'right' },
  mia: { fontFamily: tipo.fuerte.fontFamily, color: color.azul },
  detalle: { gap: espacio[2], paddingBottom: espacio[3] },
});
