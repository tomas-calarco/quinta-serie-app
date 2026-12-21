// La demo pública: permite simular un ingreso desde la app y protege las cuentas compartidas
export const MODO_DEMO = process.env.MODO_DEMO === 'true'

// Reglas del gimnasio. Todos los valores son PLACEHOLDER hasta que el cliente los confirme.
export const REGLAS = {
  // Días después del vencimiento en que se puede entrar igual, con aviso
  diasGracia: 3,

  // Se puede pagar por adelantado mientras falten como mucho estos días para el vencimiento
  diasPagoAdelantado: 31,
  // Cuánto dura el link de pago de Mercado Pago
  minutosLinkPago: 30,

  // El QR cambia cada tantos segundos. También se acepta el anterior, para que no falle justo en el cambio.
  segundosQr: 20,
  // La app baja códigos para este tiempo, por si se corta la señal en la puerta
  minutosQrAdelantados: 5,
  // Si el mismo socio vuelve a pasar antes de esto, se avisa: puede ser un QR prestado
  minutosEntreIngresos: 10,

  // Clases. Se cancela hasta estas horas antes.
  horasCancelar: 2,
  // Cuánto se le guarda un lugar al que sigue en la lista de espera, sin contar la noche
  minutosConfirmar: 30,
  pausaDesde: '22:00',
  pausaHasta: '08:00',
  // Desde estos minutos antes de la clase el lugar no se guarda: es del primero que lo toma
  minutosParaTodos: 60,
  // Cuántos días ve el socio en la agenda y cuántos quedan cargados
  diasAgenda: 7,
  diasDeClases: 14,

  // Avisos. Días antes del vencimiento, y a qué hora salen los de cuota.
  diasAvisoCuota: 3,
  horaAvisoCuota: '09:00',
  // El resumen del panel muestra las cuotas que vencen en estos días
  diasPorVencer: 7,
  // Recordatorio de una clase reservada, cuando todavía se puede cancelar. Si cae de madrugada, sale la noche anterior.
  minutosRecordatorio: 150,
  horaRecordatorioNoche: '21:00',

  // Cuánto dura el código para activar la cuenta
  diasActivacion: 7,
}
