import { Text } from 'react-native';
import { Pantalla, Titulo } from '@/componentes/ui';
import { tipo } from '@/tema';

export default function PantallaClases() {
  return (
    <Pantalla>
      <Titulo>Clases</Titulo>
      <Text style={[tipo.cuerpoL, { marginTop: 16 }]}>Acá va la agenda de clases, en la etapa 5.</Text>
    </Pantalla>
  );
}
