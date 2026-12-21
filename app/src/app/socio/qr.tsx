import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { Cuenta } from '@/componentes/dibujos';
import { Boton, EstadoCuota, MensajeError, Pantalla, Problema, Titulo } from '@/componentes/ui';
import { api, type DatosQr } from '@/lib/api';
import { hora } from '@/lib/fechas';
import { useSesion } from '@/lib/sesion';
import { useBrilloAlto } from '@/lib/use-brillo';
import { useConsulta } from '@/lib/use-consulta';
import { color, espacio, radio, tipo } from '@/tema';

// Cada cuánto se fija si recepción ya leyó el QR (y trae códigos nuevos)
const MS_ACTUALIZAR = 5000;
// Durante cuánto se muestra el resultado del último ingreso
const MS_RECIENTE = 2 * 60 * 1000;

export default function PantallaQr() {
  const { datos, recibidoEn, error, reintentar } = useConsulta<DatosQr>('/api/socio/qr', { cadaMs: MS_ACTUALIZAR });
  const [reloj, setReloj] = useState(() => Date.now());
  // El ingreso que el socio ya vio y cerró
  const [visto, setVisto] = useState('');

  useEffect(() => {
    const r = setInterval(() => setReloj(Date.now()), 500);
    return () => clearInterval(r);
  }, []);

  // Hora del servidor: la del celular más la diferencia. Así anda aunque el celular esté atrasado.
  const ahora = datos ? Math.max(reloj, recibidoEn) + (datos.ahora - recibidoEn) : 0;
  const actual = datos?.codigos.find((c) => ahora >= c.desde && ahora < c.hasta);
  const ultimoIngreso = datos?.ultimoIngreso;
  const clave = ultimoIngreso ? `${ultimoIngreso.id}-${ultimoIngreso.permitido}` : '';
  const reciente = ultimoIngreso && clave !== visto && ahora - new Date(ultimoIngreso.fecha).getTime() < MS_RECIENTE ? ultimoIngreso : null;
  useBrilloAlto(Boolean(actual) && !reciente?.permitido);

  if (!datos) {
    return (
      <Pantalla>
        <Titulo>Mi QR</Titulo>
        <View style={estilos.bloque}>
          {error ? <Problema mensaje={error} reintentar={reintentar} /> : <Text style={tipo.cuerpoL}>Cargando…</Text>}
        </View>
      </Pantalla>
    );
  }

  const { cuota, entrenamientosDelMes } = datos;

  if (reciente?.permitido) {
    return (
      <Pantalla>
        <Titulo>Ingreso registrado</Titulo>
        <View style={estilos.bloque} role="status">
          <Text style={tipo.cuerpoL}>Entraste a las {hora(reciente.fecha)}. Con este llevás {entrenamientosDelMes === 1 ? '1 entrenamiento' : `${entrenamientosDelMes} entrenamientos`} en el mes.</Text>
          <View style={estilos.cuenta}>
            <Text style={tipo.cifra}>{entrenamientosDelMes}</Text>
            <Cuenta key={clave} total={entrenamientosDelMes} dibujarUltimo />
          </View>
          <Boton texto="Volver a mi QR" variante="secundario" onPress={() => setVisto(clave)} />
        </View>
      </Pantalla>
    );
  }

  return (
    <Pantalla>
      <Titulo>Mi QR</Titulo>
      <View style={estilos.bloque}>
        <EstadoCuota estado={cuota.estado} />
        {reciente && cuota.estado === 'DEBE' ? <MensajeError>No pudiste pasar porque tu cuota está vencida. Hablá con recepción.</MensajeError> : null}
        <Text style={tipo.cuerpoL}>
          {cuota.estado === 'DEBE' ? 'Para entrar tenés que ponerte al día.' : 'Mostralo en la entrada, frente a la cámara.'}
        </Text>

        <View style={estilos.marco}>
          {actual ? (
            <>
              <View role="img" aria-label="Código QR para entrar al gimnasio">
                <QRCode value={actual.codigo} size={260} color={color.tinta} backgroundColor={color.blanco} ecl="M" />
              </View>
              <View style={estilos.barra} aria-hidden>
                <View style={[estilos.avance, { width: `${((actual.hasta - ahora) / (actual.hasta - actual.desde)) * 100}%` }]} />
              </View>
            </>
          ) : (
            <View style={estilos.sinCodigo}>
              <Text style={[tipo.cuerpoL, { textAlign: 'center' }]}>Necesitás conexión para ver un código nuevo.</Text>
              <Boton texto="Reintentar" variante="secundario" onPress={reintentar} />
            </View>
          )}
        </View>

        <Text style={[tipo.chico, { textAlign: 'center' }]}>
          {error && actual ? 'Sin conexión. Tu código sigue sirviendo unos minutos.' : 'Cambia cada 20 segundos: una captura no sirve.'}
        </Text>
        {datos.puedeSimular ? <Simular alTerminar={reintentar} /> : null}
      </View>
    </Pantalla>
  );
}

// Solo en la demo: hace de cuenta que recepción leyó el QR
function Simular({ alTerminar }: { alTerminar: () => void }) {
  const { token } = useSesion();
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState('');

  async function simular() {
    setMensaje('');
    setEnviando(true);
    try {
      const { motivo } = await api<{ pasa: boolean; motivo: string }>('/api/socio/simular-ingreso', { method: 'POST', token });
      if (motivo === 'REPETIDO') setMensaje('Ya entraste hace un momento. Podés volver a probar en 10 minutos.');
      alTerminar();
    } catch (e) {
      setMensaje(e instanceof Error ? e.message : 'Algo salió mal. Probá de nuevo.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <View style={estilos.demo}>
      <Text style={tipo.chico}>Esto es una demo: si no tenés el panel abierto con una cámara, simulá la lectura.</Text>
      <Boton texto="Simular ingreso" variante="secundario" onPress={simular} cargando={enviando} textoCargando="Registrando…" />
      {mensaje ? <Text role="status" style={tipo.cuerpo}>{mensaje}</Text> : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  bloque: { gap: espacio[3], marginTop: espacio[3] },
  marco: { alignSelf: 'center', alignItems: 'center', gap: espacio[3], padding: espacio[4], borderRadius: radio.md, borderWidth: 1, borderColor: color.borde, backgroundColor: color.blanco },
  barra: { width: 260, height: 6, backgroundColor: color.borde },
  avance: { height: 6, backgroundColor: color.tinta },
  sinCodigo: { width: 260, height: 282, justifyContent: 'center', gap: espacio[3] },
  cuenta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: espacio[3] },
  demo: { gap: espacio[3], paddingTop: espacio[3], borderTopWidth: 1, borderTopColor: color.borde },
});
