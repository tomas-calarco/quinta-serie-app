import { Text } from 'react-native';
import { Pantalla, Titulo } from '@/componentes/ui';
import { tipo } from '@/tema';

export default function PantallaCuota() {
  return (
    <Pantalla>
      <Titulo>Cuota</Titulo>
      <Text style={[tipo.cuerpoL, { marginTop: 16 }]}>Acá va el pago de la cuota, en la etapa 4.</Text>
    </Pantalla>
  );
}
