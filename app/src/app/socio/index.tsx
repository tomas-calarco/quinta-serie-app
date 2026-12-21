import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Cuenta } from '@/componentes/dibujos';
import LugarOfrecido from '@/componentes/lugar-ofrecido';
import { Boton, EstadoCuota, Pantalla, Problema, Seccion, Titulo } from '@/componentes/ui';
import type { Cuota, Inicio } from '@/lib/api';
import { diaRelativo, diasEntre, fechaLarga, hora, nombreDelMes } from '@/lib/fechas';
import { useSesion } from '@/lib/sesion';
import { useConsulta } from '@/lib/use-consulta';
import { espacio, tipo } from '@/tema';

const dias = (n: number) => (n === 1 ? '1 día' : `${n} días`);

// El número protagonista y qué significa, según cómo esté la cuota
function resumenCuota(cuota: Cuota, hoy: string): [cifra: string, texto: string] {
  const vence = fechaLarga(cuota.venceEl);
  if (cuota.estado === 'AL_DIA') {
    return cuota.diasRestantes === 0
      ? ['Hoy', `vence tu cuota. Podés entrar hasta el ${fechaLarga(cuota.graciaHasta)}.`]
      : [dias(cuota.diasRestantes), `para que venza tu cuota, el ${vence}.`];
  }
  if (cuota.estado === 'GRACIA') {
    const quedan = diasEntre(hoy, cuota.graciaHasta);
    return quedan === 0
      ? ['Hoy', `es el último día que podés entrar. Tu cuota venció el ${vence}.`]
      : [dias(quedan), `para ponerte al día. Tu cuota venció el ${vence} y podés entrar hasta el ${fechaLarga(cuota.graciaHasta)}.`];
  }
  return [dias(-cuota.diasRestantes), 'de cuota vencida. Pagala para volver a entrar y reservar clases.'];
}

export default function PantallaInicio() {
  const { usuario, salir } = useSesion();
  const { datos, error, reintentar } = useConsulta<Inicio>('/api/socio/inicio');
  const saludo = <Titulo>Hola, {usuario?.nombre.split(' ')[0]}</Titulo>;

  if (!datos) {
    return (
      <Pantalla>
        {saludo}
        <View style={{ marginTop: espacio[4] }}>
          {error ? <Problema mensaje={error} reintentar={reintentar} /> : <Text style={tipo.cuerpoL}>Cargando…</Text>}
        </View>
      </Pantalla>
    );
  }

  const { cuota, proximaClase, entrenamientosDelMes, socio, hoy } = datos;
  const [cifra, texto] = resumenCuota(cuota, hoy);
  const debe = cuota.estado === 'DEBE';

  return (
    <Pantalla>
      {saludo}
      {error ? <View style={{ marginTop: espacio[3] }}><Problema mensaje={error} reintentar={reintentar} /></View> : null}

      {datos.ofertas.map((c) => <LugarOfrecido key={c.id} clase={c} hoy={hoy} alCambiar={reintentar} />)}

      <View style={estilos.cuota}>
        <EstadoCuota estado={cuota.estado} />
        <View>
          <Text style={tipo.cifra}>{cifra}</Text>
          <Text style={tipo.cuerpoL}>{texto}</Text>
        </View>
        {debe
          ? <Boton texto="Ver mi cuota" onPress={() => router.navigate('/socio/cuota')} />
          : <Boton texto="Mostrar mi QR" onPress={() => router.navigate('/socio/qr')} />}
      </View>

      <Seccion titulo="Tu próxima clase">
        {proximaClase ? (
          <View>
            <Text style={tipo.fuerte}>{proximaClase.actividad}</Text>
            <Text style={tipo.cuerpo}>{diaRelativo(proximaClase.dia, hoy)} a las {hora(proximaClase.inicio)}, con {proximaClase.profe}</Text>
          </View>
        ) : !socio.plan.incluyeClases ? (
          <View>
            <Text style={tipo.cuerpo}>Tu plan {socio.plan.nombre} no incluye clases.</Text>
            <Boton texto="Ver planes" variante="quieto" onPress={() => router.navigate('/socio/cuota')} />
          </View>
        ) : debe ? (
          <Text style={tipo.cuerpo}>Vas a poder reservar cuando estés al día.</Text>
        ) : (
          <View>
            <Text style={tipo.cuerpo}>No tenés clases reservadas.</Text>
            <Boton texto="Ver clases" variante="quieto" onPress={() => router.navigate('/socio/clases')} />
          </View>
        )}
      </Seccion>

      <Seccion titulo={`Entrenamientos de ${nombreDelMes(hoy)}`}>
        {entrenamientosDelMes ? (
          <View style={estilos.cuenta}>
            <Text style={tipo.titulo}>{entrenamientosDelMes}</Text>
            <Cuenta total={entrenamientosDelMes} />
          </View>
        ) : (
          <Text style={tipo.cuerpo}>Todavía no viniste este mes.</Text>
        )}
      </Seccion>

      <View style={estilos.salir}>
        <Boton texto="Cerrar sesión" variante="quieto" onPress={salir} />
      </View>
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  cuota: { gap: espacio[3], marginTop: espacio[4] },
  cuenta: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  salir: { marginTop: espacio[4] },
});
