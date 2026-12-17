import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import { Palotes } from '@/componentes/dibujos';
import { Boton, Campo, MensajeError, Pantalla, Titulo } from '@/componentes/ui';
import { useSesion } from '@/lib/sesion';
import { color, espacio, tipo } from '@/tema';

// Cuentas demo públicas (también están en el README). No son secretos.
const DEMOS = [
  { texto: 'Lucía, al día', email: 'lucia@quinta-serie.test' },
  { texto: 'Bruno, en días de gracia', email: 'bruno@quinta-serie.test' },
  { texto: 'Carla, con la cuota vencida', email: 'carla@quinta-serie.test' },
];
const PASSWORD_DEMO = 'demo1234';

export default function Login() {
  const { entrar } = useSesion();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(e = email, p = password) {
    setError('');
    if (!e.trim() || !p) {
      setError('Completá el email y la contraseña.');
      return;
    }
    setEnviando(true);
    try {
      // Al quedar la sesión abierta, la navegación pasa sola a las pantallas del socio
      await entrar(e, p);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Algo salió mal. Probá de nuevo.');
      setEnviando(false);
    }
  }

  function usarDemo(demoEmail: string) {
    setEmail(demoEmail);
    setPassword(PASSWORD_DEMO);
    enviar(demoEmail, PASSWORD_DEMO);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Pantalla>
        <View style={estilos.marca}>
          <Palotes alto={56} />
          <Titulo>Quinta Serie</Titulo>
          <Text style={[tipo.cuerpoL, { color: color.gris }]}>Entrá, entrená y reservá tus clases.</Text>
        </View>

        <View style={estilos.form}>
          <Campo
            etiqueta="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="username"
            error={Boolean(error)}
          />
          <Campo
            etiqueta="Contraseña"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="current-password"
            textContentType="password"
            onSubmitEditing={() => enviar()}
            error={Boolean(error)}
          />
          {error ? <MensajeError>{error}</MensajeError> : null}
          <Boton texto="Entrar" onPress={() => enviar()} cargando={enviando} textoCargando="Entrando…" />
          <Boton texto="Activar mi cuenta" variante="quieto" onPress={() => router.push('/activar')} />
        </View>

        <View style={estilos.demo}>
          <Text role="heading" aria-level={2} style={tipo.subtitulo}>Probá la demo</Text>
          {DEMOS.map((d) => (
            <Boton key={d.email} texto={d.texto} variante="secundario" onPress={() => usarDemo(d.email)} deshabilitado={enviando} />
          ))}
          <Text style={tipo.chico}>Son cuentas compartidas: no pongas datos reales. Todo se reinicia cada noche.</Text>
        </View>
      </Pantalla>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  marca: { gap: espacio[2], paddingTop: espacio[4] },
  form: { gap: espacio[4], marginTop: espacio[5] },
  demo: { gap: espacio[3], marginTop: espacio[5], paddingTop: espacio[4], borderTopWidth: 1, borderTopColor: color.borde },
});
