-- AlterTable
ALTER TABLE "contratos" ADD COLUMN     "data_fim" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "data_inicio" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "semestre" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "valor_total" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- Backfill existing contracts with 6-month cycle values
UPDATE "contratos"
SET
  "data_inicio" = "data_criacao",
  "data_fim" = "data_criacao" + INTERVAL '6 months',
  "semestre" = EXTRACT(YEAR FROM "data_criacao")::TEXT || '/' || CASE WHEN EXTRACT(MONTH FROM "data_criacao") <= 6 THEN '1' ELSE '2' END,
  "valor_total" = "valor_mensal" * 6;
