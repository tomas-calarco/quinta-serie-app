import { app } from './app.js'
import { avanzarVencidas } from './clases/reservas.js'

const port = Number(process.env.API_PORT ?? 3011)
app.listen(port, () => console.log(`API de Quinta Serie en http://localhost:${port}`))

// La lista de espera avanza aunque nadie mire la app. En Vercel no hay un proceso siempre prendido: ahí se avanza
// cuando alguien mira las clases.
setInterval(() => avanzarVencidas().catch((e) => console.error(`No se pudo avanzar la lista de espera: ${e.message}`)), 30_000).unref()
