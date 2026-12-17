// Dos sonidos hechos en el momento, sin archivos: agudo y corto si pasa, grave y doble si no
let contexto

// Los navegadores solo dejan sonar después de un toque: se llama al prender la cámara
export function prepararSonido() {
  contexto ??= new AudioContext()
  contexto.resume()
}

function tono(frecuencia, desde, dura) {
  const oscilador = contexto.createOscillator()
  const volumen = contexto.createGain()
  const t = contexto.currentTime + desde
  oscilador.frequency.value = frecuencia
  volumen.gain.setValueAtTime(0.2, t)
  volumen.gain.exponentialRampToValueAtTime(0.001, t + dura)
  oscilador.connect(volumen).connect(contexto.destination)
  oscilador.start(t)
  oscilador.stop(t + dura)
}

export function sonar(pasa) {
  if (!contexto) return
  if (pasa) tono(880, 0, 0.18)
  else [0, 0.22].forEach((desde) => tono(196, desde, 0.2))
}
