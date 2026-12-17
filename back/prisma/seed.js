// Deja la base como recién hecha: planes, cuentas demo, clases y reservas de ejemplo.
// Se puede correr varias veces: BORRA lo que haya y vuelve a cargar el ejemplo.
import 'dotenv/config'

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
