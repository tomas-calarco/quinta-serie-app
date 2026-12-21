import { app } from './app.js'
import { hacerTareas } from './avisos/tareas.js'

const port = Number(process.env.API_PORT ?? 3011)
app.listen(port, () => console.log(`API de Quinta Serie en http://localhost:${port}`))

// La lista de espera y los avisos avanzan aunque nadie mire la app. En Vercel no hay un proceso siempre prendido:
// ahí se ponen al día cuando alguien usa la app o el panel, y con la tarea de cada mañana (ver vercel.json).
setInterval(() => hacerTareas().catch((e) => console.error(`No se pudieron hacer las tareas: ${e.message}`)), 30_000).unref()
