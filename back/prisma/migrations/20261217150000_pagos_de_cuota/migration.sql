-- AlterEnum
ALTER TYPE "EstadoPago" ADD VALUE 'ANULADO';

-- AlterTable
ALTER TABLE "Pago" ADD COLUMN     "mpOrdenId" TEXT,
ADD COLUMN     "mpPagoId" TEXT,
ADD COLUMN     "mpReferencia" TEXT,
ADD COLUMN     "mpUrl" TEXT,
ADD COLUMN     "mpVenceEl" TIMESTAMP(3),
ADD COLUMN     "venciaEl" DATE;

-- CreateIndex
CREATE UNIQUE INDEX "Pago_mpReferencia_key" ON "Pago"("mpReferencia");

-- CreateIndex
CREATE UNIQUE INDEX "Pago_mpOrdenId_key" ON "Pago"("mpOrdenId");

-- CreateIndex
CREATE UNIQUE INDEX "Pago_mpPagoId_key" ON "Pago"("mpPagoId");

