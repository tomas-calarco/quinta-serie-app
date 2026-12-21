-- AlterTable
ALTER TABLE "Aviso" ADD COLUMN     "clave" TEXT NOT NULL,
ADD COLUMN     "enviadoEn" TIMESTAMP(3),
ADD COLUMN     "novedadId" INTEGER;

-- CreateTable
CREATE TABLE "Novedad" (
    "id" SERIAL NOT NULL,
    "titulo" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Novedad_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Aviso_enviadoEn_idx" ON "Aviso"("enviadoEn");

-- CreateIndex
CREATE INDEX "Aviso_novedadId_idx" ON "Aviso"("novedadId");

-- CreateIndex
CREATE UNIQUE INDEX "Aviso_socioId_clave_key" ON "Aviso"("socioId", "clave");

-- AddForeignKey
ALTER TABLE "Aviso" ADD CONSTRAINT "Aviso_novedadId_fkey" FOREIGN KEY ("novedadId") REFERENCES "Novedad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

