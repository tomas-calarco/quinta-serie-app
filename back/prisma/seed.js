// Deja la base como recién hecha: planes, cuentas demo, clases y reservas de ejemplo.
// Se puede correr varias veces: BORRA lo que haya y vuelve a cargar el ejemplo.
import 'dotenv/config'

// En un gimnasio real esto borraría a todos los socios
if (process.env.MODO_DEMO !== 'true') {
  console.error('Esto borra todos los datos. Solo se puede usar con MODO_DEMO=true en el .env.')
  process.exit(1)
}

const { prisma } = await import('../src/db.js')
const { reiniciarDemo } = await import('../src/demo/reiniciar.js')

try {
  const { socios, clases, reservas } = await reiniciarDemo()
  console.log(`Demo lista: ${socios} socios, ${clases} clases y ${reservas} reservas de ejemplo.`)
} catch (e) {
  console.error(e)
  process.exitCode = 1
} finally {
  await prisma.$disconnect()
}
