import { useState } from 'react';
import { Linking, Platform, Text, View } from 'react-native';
import { Boton, Campo, Interruptor, MensajeError, Seccion } from '@/componentes/ui';
import { api, type DatosCuota } from '@/lib/api';
import { fechaLarga } from '@/lib/fechas';
import { useSesion } from '@/lib/sesion';
import { espacio, tipo } from '@/tema';

async function abrir(url: string) {
  if (Platform.OS === 'web') window.location.assign(url);
  else await Linking.openURL(url);
}

// Prender y apagar el cobro automático de la cuota. La tarjeta se carga en Mercado Pago, nunca en la app.
export default function Renovacion({ datos, alCambiar }: { datos: DatosCuota; alCambiar: () => void }) {
  const { token } = useSesion();
  const { cuota, alPagar, renovacion, renovacionDisponible, esDemo } = datos;
  const [pideEmail, setPideEmail] = useState(false);
  const [email, setEmail] = useState('');
  const [ocupado, setOcupado] = useState('');
  const [error, setError] = useState('');
  const ruta = '/api/socio/cuota/renovacion';

  async function hacer(boton: string, accion: () => Promise<unknown>) {
    setError('');
    setOcupado(boton);
    try {
      await accion();
      setPideEmail(false);
      alCambiar();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Algo salió mal. Probá de nuevo.');
    }
    setOcupado('');
  }

  const prender = () =>
    hacer('prender', async () => {
      const { url } = await api<{ url: string | null }>(ruta, { method: 'POST', token, body: { email } });
      if (url) await abrir(url);
    });
  const apagar = () => hacer('apagar', () => api(ruta, { method: 'DELETE', token }));

  function cambiar(prendido: boolean) {
    setError('');
    if (!prendido && renovacion) apagar();
    else if (!prendido) setPideEmail(false);
    else if (esDemo) prender();
    else setPideEmail(true);
  }

  // Vencida primero se paga: después se puede prender
  if (!renovacion && (!renovacionDisponible || cuota.diasRestantes <= 0)) return null;

  const pesos = '$' + alPagar.plan.precio.toLocaleString('es-AR');
  const activa = renovacion?.estado === 'ACTIVA';
  const fallo = activa && cuota.estado !== 'AL_DIA';
  const pendiente = renovacion?.estado === 'PENDIENTE';

  return (
    <Seccion titulo="Renovación automática">
      <View style={{ gap: espacio[2] }}>
        <Interruptor etiqueta="Renovar todos los meses" prendido={Boolean(renovacion) || pideEmail} deshabilitado={Boolean(ocupado)} onCambiar={cambiar} />
        {!renovacion && !pideEmail ? <Text style={tipo.cuerpo}>Prendela y tu cuota se paga sola el día que vence. La apagás cuando quieras.</Text> : null}
        {activa && !fallo ? (
          <Text style={tipo.cuerpo}>
            El {fechaLarga(cuota.venceEl)} se cobran {pesos}, plan {alPagar.plan.nombre}. Si la apagás, conservás los días que ya pagaste.
          </Text>
        ) : null}
        {fallo ? (
          <Text style={tipo.cuerpo} role="alert">
            No pudimos cobrar tu cuota. Pagala desde acá o en recepción.{esDemo ? '' : ' Al pagarla a mano, la renovación se apaga para no cobrarte dos veces. Después la podés volver a prender.'}
          </Text>
        ) : null}
        {pideEmail && !renovacion ? (
          <View style={{ gap: espacio[2] }}>
            <Campo
              etiqueta="Email de tu cuenta de Mercado Pago"
              value={email}
              onChangeText={setEmail}
              error={Boolean(error)}
              autoCapitalize="none"
              autoComplete="email"
              inputMode="email"
              onSubmitEditing={prender}
            />
            <Text style={tipo.cuerpo}>Autorizás el cobro una sola vez en Mercado Pago. El primero es el {fechaLarga(cuota.venceEl)}, de {pesos}.</Text>
            <Boton texto="Autorizar en Mercado Pago" textoCargando="Abriendo Mercado Pago…" cargando={ocupado === 'prender'} deshabilitado={Boolean(ocupado)} onPress={prender} />
          </View>
        ) : null}
        {pendiente ? (
          <View style={{ gap: espacio[2] }}>
            <Text style={tipo.cuerpo}>Falta que autorices el cobro en Mercado Pago. Hasta entonces no se cobra nada.</Text>
            {renovacion.url ? <Boton texto="Autorizar en Mercado Pago" deshabilitado={Boolean(ocupado)} onPress={() => abrir(renovacion.url!)} /> : null}
          </View>
        ) : null}
        {error ? <MensajeError>{error}</MensajeError> : null}
        {activa && esDemo ? (
          <View style={{ gap: espacio[2] }}>
            <Boton
              texto="Simular renovación"
              variante="secundario"
              textoCargando="Simulando…"
              cargando={ocupado === 'simular'}
              deshabilitado={Boolean(ocupado)}
              onPress={() => hacer('simular', () => api(ruta + '/simular', { method: 'POST', token, body: { venceEl: cuota.venceEl } }))}
            />
            <Text style={tipo.chico}>Es una demo: hace de cuenta que hoy vence la cuota y la cobra sola.</Text>
          </View>
        ) : null}
      </View>
    </Seccion>
  );
}
