-- AlterTable
ALTER TABLE "rotas" ADD COLUMN     "sentido" TEXT NOT NULL DEFAULT 'Ida';

-- CreateTable
CREATE TABLE "paradas_rota" (
    "id" SERIAL NOT NULL,
    "rota_id" INTEGER NOT NULL,
    "ordem" INTEGER NOT NULL,
    "tipo" TEXT NOT NULL,
    "aluno_id" INTEGER,
    "escola_id" INTEGER,
    "horario_estimado" TEXT NOT NULL,
    "endereco" TEXT NOT NULL,

    CONSTRAINT "paradas_rota_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "paradas_rota" ADD CONSTRAINT "paradas_rota_rota_id_fkey" FOREIGN KEY ("rota_id") REFERENCES "rotas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "paradas_rota" ADD CONSTRAINT "paradas_rota_aluno_id_fkey" FOREIGN KEY ("aluno_id") REFERENCES "alunos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "paradas_rota" ADD CONSTRAINT "paradas_rota_escola_id_fkey" FOREIGN KEY ("escola_id") REFERENCES "escolas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill Rota.sentido and migrate existing aluno_rota rows into paradas_rota
UPDATE "rotas"
SET "sentido" = CASE WHEN LOWER("nome") LIKE '%volta%' THEN 'Volta' ELSE 'Ida' END;

INSERT INTO "paradas_rota" ("rota_id", "ordem", "tipo", "aluno_id", "escola_id", "horario_estimado", "endereco")
SELECT
  ar."rota_id",
  ROW_NUMBER() OVER (PARTITION BY ar."rota_id" ORDER BY ar."ordem_embarque", ar."aluno_id"),
  CASE WHEN r."sentido" = 'Volta' THEN 'desembarque_aluno' ELSE 'embarque_aluno' END,
  ar."aluno_id",
  NULL,
  ar."horario_embarque_estimado",
  ar."endereco_embarque"
FROM "aluno_rota" ar
JOIN "rotas" r ON r."id" = ar."rota_id";
