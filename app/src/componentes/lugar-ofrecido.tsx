import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Boton, MensajeError } from '@/componentes/ui';
import { api, type Clase } from '@/lib/api';
import { diaRelativo, hora } from '@/lib/fechas';
import { useSesion } from '@/lib/sesion';
import { color, espacio, radio, tipo } from '@/tema';

// Se liberó un lugar y está guardado para este socio por un rato
export default function LugarOfrecido({ clase, hoy, alCambiar }: { clase: Clase; hoy: string; alCambiar: () => void }) {
  const { token } = useSesion();
  const [ocupado, setOcupado] = useState('');
  const [error, setError] = useState('');

  async function responder(method: 'POST' | 'DELETE') {
    setError('');
    setOcupado(method);
    try {
      await api(`/api/socio/clases/${clase.id}/reserva`, { method, token, body: method === 'POST' ? {} : undefined });
      alCambiar();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Algo salió mal. Probá de nuevo.');
    }
    setOcupado('');
  }

  const cuando = diaRelativo(clase.dia, hoy).toLowerCase();
  return (
    <View style={estilos.bloque} role="status">
      <Text style={tipo.subtitulo}>Se liberó un lugar</Text>
      <Text style={tipo.cuerpo}>{clase.actividad}, {cuando} a las {hora(clase.inicio)}, con {clase.profe}.</Text>
      {clase.confirmarHasta ? (
        <Text style={tipo.fuerte}>
          Confirmá antes de las {hora(clase.confirmarHasta)}{clase.confirmarDia !== hoy ? ' de mañana' : ''} o pasa a otra persona.
        </Text>
      ) : null}
      {!clase.sePuedeCancelar ? <Text style={tipo.cuerpo}>Falta muy poco: si lo confirmás, ya no se puede cancelar.</Text> : null}
      {error ? <MensajeError>{error}</MensajeError> : null}
      <Boton texto="Confirmar lugar" textoCargando="Confirmando…" cargando={ocupado === 'POST'} deshabilitado={Boolean(ocupado)} onPress={() => responder('POST')} />
      <Boton texto="Dejarlo pasar" variante="quieto" deshabilitado={Boolean(ocupado)} onPress={() => responder('DELETE')} />
    </View>
  );
}

const estilos = StyleSheet.create({
  bloque: { gap: espacio[2], marginTop: espacio[4], padding: espacio[3], borderRadius: radio.md, backgroundColor: color.azulSuave },
});
