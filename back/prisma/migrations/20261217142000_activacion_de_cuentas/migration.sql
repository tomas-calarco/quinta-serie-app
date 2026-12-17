-- AlterTable
ALTER TABLE "Usuario" ADD COLUMN     "accesoDesde" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "activacionHash" TEXT,
ADD COLUMN     "activacionVenceEl" TIMESTAMP(3),
ALTER COLUMN "passwordHash" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_activacionHash_key" ON "Usuario"("activacionHash");

