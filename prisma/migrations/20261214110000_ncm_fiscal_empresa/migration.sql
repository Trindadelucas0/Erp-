CREATE TABLE "NcmFiscal" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "codigo" VARCHAR(8) NOT NULL,
    "descricao" VARCHAR(300) NOT NULL,
    "cstIcms" VARCHAR(2) NOT NULL DEFAULT '00',
    "reducaoBaseIcms" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "aliquotaIcmsInterna" DECIMAL(6,2),
    "regimePisCofins" VARCHAR(20) NOT NULL DEFAULT 'tributado',
    "cest" VARCHAR(7) NOT NULL DEFAULT '',
    "aliquotaIpi" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "NcmFiscal_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "NcmFiscal_companyId_codigo_key" ON "NcmFiscal"("companyId", "codigo");
CREATE UNIQUE INDEX "NcmFiscal_companyId_id_key" ON "NcmFiscal"("companyId", "id");
ALTER TABLE "NcmFiscal" ADD CONSTRAINT "NcmFiscal_companyId_fkey"
  FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ParametrizacaoCustoVenda"
  ADD COLUMN "diasMaximoEntrega" INTEGER NOT NULL DEFAULT 30,
  ADD COLUMN "diasRetirada" INTEGER NOT NULL DEFAULT 7,
  ADD COLUMN "acaoRetiradaVencida" VARCHAR(30) NOT NULL DEFAULT 'bloquear_supervisor';

CREATE TABLE "MetaVendasMes" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "competencia" VARCHAR(7) NOT NULL,
    "geral" DECIMAL(18,2),
    "porVendedor" JSONB NOT NULL DEFAULT '{}',
    "observacoes" VARCHAR(1000) NOT NULL DEFAULT '',
    "atualizadoPor" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "MetaVendasMes_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "MetaVendasMes_companyId_competencia_key" ON "MetaVendasMes"("companyId", "competencia");
ALTER TABLE "MetaVendasMes" ADD CONSTRAINT "MetaVendasMes_companyId_fkey"
  FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
