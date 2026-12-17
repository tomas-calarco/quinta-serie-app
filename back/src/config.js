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

  // Cuánto dura el código para activar la cuenta
  diasActivacion: 7,
}
