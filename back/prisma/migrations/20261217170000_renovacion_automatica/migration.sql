-- CreateEnum
CREATE TYPE "EstadoSuscripcion" AS ENUM ('PENDIENTE', 'ACTIVA', 'CANCELADA');

-- AlterTable
ALTER TABLE "Pago" ADD COLUMN     "automatico" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "Suscripcion" (
    "id" SERIAL NOT NULL,
    "estado" "EstadoSuscripcion" NOT NULL,
    "planId" INTEGER NOT NULL,
    "monto" INTEGER NOT NULL,
    "desde" DATE NOT NULL,
    "simulada" BOOLEAN NOT NULL DEFAULT false,
    "referencia" TEXT NOT NULL,
    "mpId" TEXT,
    "mpUrl" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "socioId" INTEGER NOT NULL,

    CONSTRAINT "Suscripcion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Suscripcion_referencia_key" ON "Suscripcion"("referencia");

-- CreateIndex
CREATE UNIQUE INDEX "Suscripcion_mpId_key" ON "Suscripcion"("mpId");

-- CreateIndex
CREATE INDEX "Suscripcion_socioId_estado_idx" ON "Suscripcion"("socioId", "estado");

-- AddForeignKey
ALTER TABLE "Suscripcion" ADD CONSTRAINT "Suscripcion_socioId_fkey" FOREIGN KEY ("socioId") REFERENCES "Socio"("id") ON DELETE CASCADE ON UPDATE CASCADE;

