import { useState } from 'react';
import { Linking, Platform, StyleSheet, Text, View } from 'react-native';
import Renovacion from '@/componentes/renovacion';
import { Boton, EstadoCuota, Opcion, MensajeError, Pantalla, Problema, Seccion, Titulo } from '@/componentes/ui';
import { api, type Cuota, type DatosCuota, type OpcionPlan } from '@/lib/api';
import { fechaLarga } from '@/lib/fechas';
import { useSesion } from '@/lib/sesion';
import { useConsulta } from '@/lib/use-consulta';
import { color, espacio, radio, tipo } from '@/tema';

// Mientras hay un pago en curso se pregunta seguido, para confirmarlo apenas se acredita
const MS_ESPERANDO = 6000;
const MEDIOS = { EFECTIVO: 'Efectivo', TRANSFERENCIA: 'Transferencia', MERCADO_PAGO: 'Mercado Pago', DEMO: 'Pago simulado' } as const;
// Al día, pagar aparece recién en la última semana
const DIAS_PARA_PAGAR = 7;
const pesos = (n: number) => '$' + n.toLocaleString('es-AR');

function detalle({ estado, venceEl, graciaHasta, diasRestantes }: Cuota) {
  const vencio = 'Tu cuota venció el ' + fechaLarga(venceEl) + '. ';
  if (estado === 'AL_DIA') return diasRestantes === 0 ? 'Tu cuota vence hoy.' : 'Tu cuota vence el ' + fechaLarga(venceEl) + '.';
  if (estado === 'GRACIA') return vencio + 'Podés entrar hasta el ' + fechaLarga(graciaHasta) + '.';
  return vencio + 'Pagala para volver a entrar y reservar clases.';
}

export default function PantallaCuota() {
  const { token } = useSesion();
  const { datos, error, reintentar } = useConsulta<DatosCuota>('/api/socio/cuota', {
    cadaMs: (d) => (d?.esperandoPago || d?.renovacion?.estado === 'PENDIENTE' ? MS_ESPERANDO : 0),
  });
  // Qué botón está trabajando, y en qué parte de la pantalla va el error
  const [ocupado, setOcupado] = useState('');
  const [falla, setFalla] = useState({ donde: '', mensaje: '' });
  // "Cambiar plan" va de a un paso: elegir el plan, cómo cambiar y, si cambia hoy, pagar la diferencia
  const [cambio, setCambio] = useState<{ planId?: number; pagar?: boolean } | null>(null);
  const [verTarjeta, setVerTarjeta] = useState(false);

  if (!datos) {
    return (
      <Pantalla>
        <Titulo>Cuota</Titulo>
        <View style={{ marginTop: espacio[4] }}>
          {error ? <Problema mensaje={error} reintentar={reintentar} /> : <Text style={tipo.cuerpoL}>Cargando…</Text>}
        </View>
      </Pantalla>
    );
  }

  const { hoy, cuota, plan, planSiguiente, planes, alPagar, mercadoPago, esperandoPago, esDemo, pagos } = datos;
  const ultimo = pagos[0];
  const recienPagado = !esperandoPago && ultimo?.dia === hoy && !ultimo.automatico && (ultimo.medio === 'MERCADO_PAGO' || ultimo.medio === 'DEMO');
  const alDia = cuota.diasRestantes > 0;
  // Vencida se elige el plan y se paga. Al día se muestra el que tiene.
  const precio = alDia ? plan : alPagar.plan;
  const otros = planes.filter((p) => !p.actual);
  const nuevo = otros.find((p) => p.id === cambio?.planId);

  async function hacer(boton: string, donde: string, accion: () => Promise<unknown>) {
    setFalla({ donde: '', mensaje: '' });
    setOcupado(boton);
    try {
      await accion();
      reintentar();
    } catch (e) {
      setFalla({ donde, mensaje: e instanceof Error ? e.message : 'Algo salió mal. Probá de nuevo.' });
    }
    setOcupado('');
  }

  // El servidor calcula el monto y arma el link. La tarjeta se carga en Mercado Pago, nunca en la app.
  async function abrirMercadoPago(planId?: number) {
    const { url } = await api<{ url: string }>('/api/socio/cuota/pagar', { method: 'POST', token, body: { planId } });
    if (Platform.OS === 'web') window.location.assign(url);
    else await Linking.openURL(url);
  }

  async function simular(planId?: number) {
    const monto = planId ? planes.find((p) => p.id === planId)?.diferencia : alPagar.plan.precio;
    await api('/api/socio/cuota/simular', { method: 'POST', token, body: { planId, monto, venceEl: cuota.venceEl } });
    setCambio(null);
  }

  // Queda guardado para el próximo pago. Elegir el plan actual cancela el cambio.
  const elegir = (planId: number) =>
    hacer('plan', 'planes', async () => {
      await api('/api/socio/cuota/plan', { method: 'POST', token, body: { planId } });
      setCambio(null);
    });

  // Los dos pagos son iguales: la cuota del mes o, con un plan, la diferencia para pasar a ese
  function botonesDePago(planId?: number) {
    const donde = planId ? 'diferencia' : 'cuota';
    return (
      <View style={{ gap: espacio[2] }}>
        {mercadoPago ? (
          <Boton
            texto="Pagar con Mercado Pago"
            textoCargando="Abriendo Mercado Pago…"
            cargando={ocupado === donde + '-mp'}
            deshabilitado={Boolean(ocupado)}
            onPress={() => hacer(donde + '-mp', donde, () => abrirMercadoPago(planId))}
          />
        ) : null}
        {esDemo ? (
          <Boton
            texto="Simular pago"
            variante="secundario"
            textoCargando="Simulando…"
            cargando={ocupado === donde + '-demo'}
            deshabilitado={Boolean(ocupado)}
            onPress={() => hacer(donde + '-demo', donde, () => simular(planId))}
          />
        ) : null}
        {falla.donde === donde ? <MensajeError>{falla.mensaje}</MensajeError> : null}
        {esDemo && mercadoPago ? (
          <Boton texto={verTarjeta ? 'Ocultar la tarjeta de prueba' : 'Ver tarjeta de prueba'} variante="quieto" onPress={() => setVerTarjeta(!verTarjeta)} />
        ) : null}
        {/* Tarjeta publicada por Mercado Pago para pruebas: no es de nadie */}
        {esDemo && mercadoPago && verTarjeta ? (
          <View style={{ gap: espacio[2] }}>
            <Text style={tipo.cuerpo}>Es una demo y no se cobra nada. Abrí la app en una ventana de incógnito, porque las cuentas reales de Mercado Pago no pueden pagar acá, y nunca uses una tarjeta real:</Text>
            <View>
              <Text style={tipo.cuerpo} selectable>Mastercard 5031 7557 3453 0604</Text>
              <Text style={tipo.cuerpo}>Vence 11/30, código 123</Text>
              <Text style={tipo.cuerpo}>Titular APRO, DNI 12345678</Text>
            </View>
          </View>
        ) : null}
      </View>
    );
  }

  // Un plan para elegir
  const opcion = (p: OpcionPlan, elegida: boolean, onPress: () => void) => (
    <Opcion
      key={p.id}
      titulo={p.nombre}
      dato={pesos(p.precio)}
      detalle={p.incluyeClases ? 'Sala de musculación y todas las clases.' : 'Sala de musculación, sin clases.'}
      elegida={elegida}
      deshabilitada={Boolean(ocupado)}
      onPress={onPress}
    />
  );
  const fallaPlanes = falla.donde === 'planes' ? <MensajeError>{falla.mensaje}</MensajeError> : null;

  return (
    <Pantalla>
      <Titulo>Cuota</Titulo>
      {error ? <View style={{ marginTop: espacio[3] }}><Problema mensaje={error} reintentar={reintentar} /></View> : null}

      <View style={estilos.cuota}>
        <EstadoCuota estado={cuota.estado} />
        <Text style={tipo.cuerpoL} aria-live="polite">{recienPagado ? 'Recibimos tu pago. ' : ''}{detalle(cuota)}</Text>
        {esperandoPago ? (
          <View style={estilos.aviso} role="status">
            <Text style={tipo.fuerte}>Esperando la confirmación de Mercado Pago</Text>
            <Text style={tipo.cuerpo}>Si ya pagaste, se actualiza solo en unos segundos. Si no llegaste a pagar, podés volver a abrirlo.</Text>
          </View>
        ) : null}
        <View>
          <Text style={tipo.cifra}>{pesos(precio.precio)}</Text>
          <Text style={tipo.cuerpoL}>por mes, plan {precio.nombre}.</Text>
        </View>

        {!alDia && alPagar.puede && planes.length > 1 ? (
          <View style={{ gap: espacio[2] }}>
            <Text style={tipo.fuerte}>¿Qué plan querés pagar?</Text>
            <View role="radiogroup" aria-label="¿Qué plan querés pagar?" style={{ gap: espacio[2] }}>
              {planes.map((p) => opcion(p, p.elegido, () => elegir(p.id)))}
            </View>
            {fallaPlanes}
          </View>
        ) : null}

        {alPagar.puede && cuota.diasRestantes <= DIAS_PARA_PAGAR ? (
          <View style={{ gap: espacio[2] }}>
            {botonesDePago()}
            <Text style={tipo.cuerpo}>
              {alDia ? 'Pagás ' + pesos(alPagar.plan.precio) + ', plan ' + alPagar.plan.nombre + '. ' : ''}Quedás al día hasta el {fechaLarga(alPagar.hasta)}. {mercadoPago ? 'También podés pagar' : 'Pagala'} en recepción, en efectivo o por transferencia.
            </Text>
          </View>
        ) : null}

        {planSiguiente?.desde ? (
          <Text style={tipo.cuerpo}>
            Tenés {plan.nombre} hasta el {fechaLarga(planSiguiente.desde)}. Después seguís con {planSiguiente.nombre}, que ya está pago.
          </Text>
        ) : planSiguiente && alDia ? (
          <View style={estilos.aviso} role="status">
            <Text style={tipo.fuerte}>Cambio de plan guardado</Text>
            <Text style={tipo.cuerpo}>
              Hasta el {fechaLarga(cuota.venceEl)} seguís con {plan.nombre}. A partir del próximo mes cambiás a {planSiguiente.nombre} y pagás {pesos(alPagar.plan.precio)}.
            </Text>
            {fallaPlanes}
            <Boton texto="Cancelar el cambio" variante="quieto" textoCargando="Cancelando…" cargando={ocupado === 'plan'} deshabilitado={Boolean(ocupado)} onPress={() => elegir(plan.id)} />
          </View>
        ) : alDia && otros.length > 0 && !cambio ? (
          <Boton texto="Cambiar plan" variante="secundario" onPress={() => setCambio({})} />
        ) : null}
      </View>

      {cambio && alDia && !planSiguiente ? (
        <Seccion titulo="Cambiar plan">
          <View role="radiogroup" aria-label="Plan nuevo" style={{ gap: espacio[2] }}>
            {otros.map((p) => opcion(p, p.id === nuevo?.id, () => setCambio({ planId: p.id })))}
          </View>
          {nuevo && nuevo.diferencia !== null && !cambio.pagar ? (
            <View style={{ gap: espacio[2] }}>
              <Text style={tipo.cuerpo}>
                Podés cambiar hoy y pagar solo la diferencia por los días que quedan hasta el {fechaLarga(cuota.venceEl)}, o esperar y pagar {pesos(nuevo.precio)} a partir del próximo mes.
              </Text>
              <Boton texto={'Cambiar hoy por ' + pesos(nuevo.diferencia)} deshabilitado={Boolean(ocupado)} onPress={() => setCambio({ planId: nuevo.id, pagar: true })} />
              <Boton texto="Cambiar el próximo mes" variante="secundario" textoCargando="Guardando…" cargando={ocupado === 'plan'} deshabilitado={Boolean(ocupado)} onPress={() => elegir(nuevo.id)} />
            </View>
          ) : null}
          {nuevo && nuevo.diferencia !== null && cambio.pagar ? (
            <View style={{ gap: espacio[2] }}>
              <Text style={tipo.fuerte}>Diferencia a pagar: {pesos(nuevo.diferencia)}</Text>
              {botonesDePago(nuevo.id)}
              {mercadoPago || esDemo ? null : <Text style={tipo.cuerpo}>Pagala en recepción, en efectivo o por transferencia.</Text>}
            </View>
          ) : null}
          {nuevo && nuevo.diferencia === null ? (
            <View style={{ gap: espacio[2] }}>
              <Text style={tipo.cuerpo}>
                A partir del próximo mes cambiás a {nuevo.nombre} y pagás {pesos(nuevo.precio)}. Hasta el {fechaLarga(cuota.venceEl)} seguís con {plan.nombre}.
              </Text>
              <Boton texto="Confirmar cambio" textoCargando="Guardando…" cargando={ocupado === 'plan'} deshabilitado={Boolean(ocupado)} onPress={() => elegir(nuevo.id)} />
            </View>
          ) : null}
          {fallaPlanes}
          <Boton texto="Cancelar" variante="quieto" deshabilitado={Boolean(ocupado)} onPress={() => setCambio(null)} />
        </Seccion>
      ) : null}

      <Renovacion datos={datos} alCambiar={reintentar} />

      <Seccion titulo="Tus pagos">
        {pagos.length === 0 ? <Text style={tipo.cuerpo}>Todavía no hay pagos.</Text> : null}
        <View role="list">
          {pagos.map((p, i) => (
            <View key={p.id} role="listitem" style={[estilos.pago, i > 0 && estilos.linea]}>
              <View style={{ flex: 1 }}>
                <Text style={tipo.fuerte}>{fechaLarga(p.dia)}</Text>
                <Text style={tipo.chico}>
                  {p.automatico ? 'Renovación automática' : MEDIOS[p.medio]}, {p.tipo === 'DIFERENCIA' ? 'cambio a ' + p.plan : p.plan + (p.hasta ? ' hasta el ' + fechaLarga(p.hasta) : '')}
                </Text>
              </View>
              <Text style={tipo.fuerte}>{pesos(p.monto)}</Text>
            </View>
          ))}
        </View>
      </Seccion>
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  cuota: { gap: espacio[3], marginTop: espacio[4] },
  aviso: { gap: espacio[2], padding: espacio[3], borderRadius: radio.md, backgroundColor: color.azulSuave },
  pago: { flexDirection: 'row', alignItems: 'center', gap: espacio[3], paddingVertical: espacio[3] },
  linea: { borderTopWidth: 1, borderTopColor: color.borde },
});
