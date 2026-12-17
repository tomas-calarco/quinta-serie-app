import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Text, View } from 'react-native';
import { Boton, Campo, MensajeError, Pantalla, Titulo } from '@/componentes/ui';
import { useSesion } from '@/lib/sesion';
import { espacio, tipo } from '@/tema';

// El socio crea su contraseña con el código que le dio recepción. También sirve si se la olvidó.
export default function Activar() {
  const { activar } = useSesion();
  const [codigo, setCodigo] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar() {
    setError('');
    if (!codigo.trim() || !password) {
      setError('Completá el código y la contraseña.');
      return;
    }
    setEnviando(true);
    try {
      // Al quedar la sesión abierta, la navegación pasa sola a las pantallas del socio
      await activar(codigo, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Algo salió mal. Probá de nuevo.');
      setEnviando(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Pantalla>
        <Titulo>Activar mi cuenta</Titulo>
        <Text style={[tipo.cuerpoL, { marginTop: espacio[2] }]}>Escribí el código que te dieron en recepción y elegí una contraseña. Si te la olvidaste, pediles un código nuevo.</Text>
        <View style={{ gap: espacio[4], marginTop: espacio[5] }}>
          <Campo etiqueta="Código de activación" value={codigo} onChangeText={setCodigo} placeholder="XXXX-XXXX" autoCapitalize="characters" autoCorrect={false} autoComplete="off" maxLength={12} error={Boolean(error)} />
          <View style={{ gap: espacio[2] }}>
            <Campo etiqueta="Contraseña nueva" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" textContentType="newPassword" onSubmitEditing={enviar} error={Boolean(error)} />
            <Text style={tipo.chico}>Al menos 8 caracteres.</Text>
          </View>
          {error ? <MensajeError>{error}</MensajeError> : null}
          <Boton texto="Activar cuenta" onPress={enviar} cargando={enviando} textoCargando="Activando…" />
          <Boton texto="Ya tengo cuenta" variante="quieto" onPress={() => router.replace('/')} />
        </View>
      </Pantalla>
    </KeyboardAvoidingView>
  );
}
