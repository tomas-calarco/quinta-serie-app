import { Text } from 'react-native';
import { Pantalla, Titulo } from '@/componentes/ui';
import { tipo } from '@/tema';

export default function PantallaQr() {
  return (
    <Pantalla>
      <Titulo>Mi QR</Titulo>
      <Text style={[tipo.cuerpoL, { marginTop: 16 }]}>Acá va tu código para entrar, en la etapa 3.</Text>
    </Pantalla>
  );
}
