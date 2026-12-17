import { Text } from 'react-native';
import { Pantalla, Titulo } from '@/componentes/ui';
import { tipo } from '@/tema';

export default function PantallaAvisos() {
  return (
    <Pantalla>
      <Titulo>Avisos</Titulo>
      <Text style={[tipo.cuerpoL, { marginTop: 16 }]}>Acá va la bandeja de avisos, en la etapa 6.</Text>
    </Pantalla>
  );
}
