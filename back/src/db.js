import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

// La base local de Prisma atiende de a una conexión: ahí va DB_CONEXIONES=1. Vacío, usa las que hagan falta.
const max = Number(process.env.DB_CONEXIONES) || undefined
const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL, max })

export const prisma = new PrismaClient({ adapter })
