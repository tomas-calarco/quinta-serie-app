import { app } from './app.js'

const port = Number(process.env.API_PORT ?? 3011)
app.listen(port, () => console.log(`API de Quinta Serie en http://localhost:${port}`))
