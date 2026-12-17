-- CreateEnum
CREATE TYPE "TipoPago" AS ENUM ('CUOTA', 'DIFERENCIA');

-- AlterEnum
ALTER TYPE "MedioPago" ADD VALUE 'DEMO';

-- AlterTable
ALTER TABLE "Pago" ADD COLUMN     "planAnteriorId" INTEGER,
ADD COLUMN     "planId" INTEGER,
ADD COLUMN     "tipo" "TipoPago" NOT NULL DEFAULT 'CUOTA';

-- AlterTable
ALTER TABLE "Socio" ADD COLUMN     "planSiguienteDesde" DATE,
ADD COLUMN     "planSiguienteId" INTEGER,
ADD COLUMN     "ultimoPagoId" INTEGER;

-- AddForeignKey
ALTER TABLE "Socio" ADD CONSTRAINT "Socio_planSiguienteId_fkey" FOREIGN KEY ("planSiguienteId") REFERENCES "Plan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

