-- CreateTable
CREATE TABLE "motoristas" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "cpf" TEXT NOT NULL,
    "data_nascimento" TIMESTAMP(3) NOT NULL,
    "telefone" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "senha_hash" TEXT NOT NULL,
    "cnh_validade" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "motoristas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vans" (
    "id" SERIAL NOT NULL,
    "motorista_id" INTEGER NOT NULL,
    "placa" TEXT NOT NULL,
    "marca" TEXT NOT NULL,
    "modelo" TEXT NOT NULL,
    "ano" INTEGER NOT NULL,
    "quantidade_lugares" INTEGER NOT NULL,
    "valor_fipe" DOUBLE PRECISION,
    "km_atual" INTEGER NOT NULL,
    "data_atualizacao_km" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "data_ultima_troca_oleo" TIMESTAMP(3),
    "km_ultima_troca_oleo" INTEGER,
    "km_proxima_troca_oleo" INTEGER NOT NULL,
    "data_ultima_vistoria" TIMESTAMP(3),
    "data_proxima_vistoria" TIMESTAMP(3),
    "valor_vistoria" DOUBLE PRECISION,
    "ipva_isento" BOOLEAN NOT NULL DEFAULT false,
    "data_vencimento_ipva" TIMESTAMP(3),
    "valor_ipva" DOUBLE PRECISION,
    "situacao_ipva" TEXT NOT NULL,
    "data_vencimento_licenciamento" TIMESTAMP(3) NOT NULL,
    "valor_licenciamento" DOUBLE PRECISION,
    "situacao_licenciamento" TEXT NOT NULL,

    CONSTRAINT "vans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "escolas" (
    "id" SERIAL NOT NULL,
    "motorista_id" INTEGER NOT NULL,
    "nome" TEXT NOT NULL,
    "cep" TEXT NOT NULL,
    "logradouro" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "complemento" TEXT,
    "bairro" TEXT NOT NULL,
    "cidade" TEXT NOT NULL,
    "uf" TEXT NOT NULL,
    "horario_entrada" TEXT NOT NULL,
    "horario_saida" TEXT NOT NULL,
    "turnos_atendidos" TEXT[],

    CONSTRAINT "escolas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "alunos" (
    "id" SERIAL NOT NULL,
    "motorista_id" INTEGER NOT NULL,
    "escola_id" INTEGER NOT NULL,
    "nome" TEXT NOT NULL,
    "data_nascimento" TIMESTAMP(3) NOT NULL,
    "endereco" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ativo',

    CONSTRAINT "alunos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "responsaveis_contratantes" (
    "id" SERIAL NOT NULL,
    "motorista_id" INTEGER NOT NULL,
    "nome" TEXT NOT NULL,
    "cpf" TEXT NOT NULL,
    "telefone" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "endereco" TEXT NOT NULL,

    CONSTRAINT "responsaveis_contratantes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "aluno_responsavel" (
    "aluno_id" INTEGER NOT NULL,
    "responsavel_id" INTEGER NOT NULL,
    "tipo_responsabilidade" TEXT NOT NULL,

    CONSTRAINT "aluno_responsavel_pkey" PRIMARY KEY ("aluno_id","responsavel_id")
);

-- CreateTable
CREATE TABLE "rotas" (
    "id" SERIAL NOT NULL,
    "motorista_id" INTEGER NOT NULL,
    "van_id" INTEGER NOT NULL,
    "nome" TEXT NOT NULL,
    "turno" TEXT NOT NULL,
    "km_estimado" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "rotas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "aluno_rota" (
    "aluno_id" INTEGER NOT NULL,
    "rota_id" INTEGER NOT NULL,
    "ordem_embarque" INTEGER NOT NULL,
    "horario_embarque_estimado" TEXT NOT NULL,
    "endereco_embarque" TEXT NOT NULL,

    CONSTRAINT "aluno_rota_pkey" PRIMARY KEY ("aluno_id","rota_id")
);

-- CreateTable
CREATE TABLE "contratos" (
    "id" SERIAL NOT NULL,
    "aluno_id" INTEGER NOT NULL,
    "responsavel_id" INTEGER NOT NULL,
    "motorista_id" INTEGER NOT NULL,
    "rota_id" INTEGER,
    "valor_mensal" DOUBLE PRECISION NOT NULL,
    "data_criacao" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL DEFAULT 'pendente',
    "link_assinatura" TEXT,
    "documento_url" TEXT,
    "api_externa_id" TEXT,
    "data_assinatura" TIMESTAMP(3),

    CONSTRAINT "contratos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gastos_van" (
    "id" SERIAL NOT NULL,
    "van_id" INTEGER NOT NULL,
    "tipo" TEXT NOT NULL,
    "valor" DOUBLE PRECISION NOT NULL,
    "data" TIMESTAMP(3) NOT NULL,
    "descricao" TEXT NOT NULL,
    "km_registrado" INTEGER NOT NULL,

    CONSTRAINT "gastos_van_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pagamentos" (
    "id" SERIAL NOT NULL,
    "contrato_id" INTEGER NOT NULL,
    "mes_referencia" TEXT NOT NULL,
    "valor" DOUBLE PRECISION NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pendente',
    "data_pagamento" TIMESTAMP(3),

    CONSTRAINT "pagamentos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notificacoes" (
    "id" SERIAL NOT NULL,
    "motorista_id" INTEGER NOT NULL,
    "chave_unica" TEXT,
    "tipo" TEXT NOT NULL,
    "mensagem" TEXT NOT NULL,
    "data_criacao" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "data_envio" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL DEFAULT 'nao_lida',

    CONSTRAINT "notificacoes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "motoristas_cpf_key" ON "motoristas"("cpf");

-- CreateIndex
CREATE UNIQUE INDEX "motoristas_email_key" ON "motoristas"("email");

-- CreateIndex
CREATE UNIQUE INDEX "vans_placa_key" ON "vans"("placa");

-- CreateIndex
CREATE UNIQUE INDEX "pagamentos_contrato_id_mes_referencia_key" ON "pagamentos"("contrato_id", "mes_referencia");

-- CreateIndex
CREATE UNIQUE INDEX "notificacoes_motorista_id_chave_unica_key" ON "notificacoes"("motorista_id", "chave_unica");

-- AddForeignKey
ALTER TABLE "vans" ADD CONSTRAINT "vans_motorista_id_fkey" FOREIGN KEY ("motorista_id") REFERENCES "motoristas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "escolas" ADD CONSTRAINT "escolas_motorista_id_fkey" FOREIGN KEY ("motorista_id") REFERENCES "motoristas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alunos" ADD CONSTRAINT "alunos_motorista_id_fkey" FOREIGN KEY ("motorista_id") REFERENCES "motoristas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alunos" ADD CONSTRAINT "alunos_escola_id_fkey" FOREIGN KEY ("escola_id") REFERENCES "escolas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "responsaveis_contratantes" ADD CONSTRAINT "responsaveis_contratantes_motorista_id_fkey" FOREIGN KEY ("motorista_id") REFERENCES "motoristas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "aluno_responsavel" ADD CONSTRAINT "aluno_responsavel_aluno_id_fkey" FOREIGN KEY ("aluno_id") REFERENCES "alunos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "aluno_responsavel" ADD CONSTRAINT "aluno_responsavel_responsavel_id_fkey" FOREIGN KEY ("responsavel_id") REFERENCES "responsaveis_contratantes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rotas" ADD CONSTRAINT "rotas_motorista_id_fkey" FOREIGN KEY ("motorista_id") REFERENCES "motoristas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rotas" ADD CONSTRAINT "rotas_van_id_fkey" FOREIGN KEY ("van_id") REFERENCES "vans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "aluno_rota" ADD CONSTRAINT "aluno_rota_aluno_id_fkey" FOREIGN KEY ("aluno_id") REFERENCES "alunos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "aluno_rota" ADD CONSTRAINT "aluno_rota_rota_id_fkey" FOREIGN KEY ("rota_id") REFERENCES "rotas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contratos" ADD CONSTRAINT "contratos_aluno_id_fkey" FOREIGN KEY ("aluno_id") REFERENCES "alunos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contratos" ADD CONSTRAINT "contratos_responsavel_id_fkey" FOREIGN KEY ("responsavel_id") REFERENCES "responsaveis_contratantes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contratos" ADD CONSTRAINT "contratos_motorista_id_fkey" FOREIGN KEY ("motorista_id") REFERENCES "motoristas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contratos" ADD CONSTRAINT "contratos_rota_id_fkey" FOREIGN KEY ("rota_id") REFERENCES "rotas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gastos_van" ADD CONSTRAINT "gastos_van_van_id_fkey" FOREIGN KEY ("van_id") REFERENCES "vans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pagamentos" ADD CONSTRAINT "pagamentos_contrato_id_fkey" FOREIGN KEY ("contrato_id") REFERENCES "contratos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notificacoes" ADD CONSTRAINT "notificacoes_motorista_id_fkey" FOREIGN KEY ("motorista_id") REFERENCES "motoristas"("id") ON DELETE CASCADE ON UPDATE CASCADE;
