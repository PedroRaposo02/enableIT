-- Esquema da base de dados do enableIT (camada de dados).
-- É o modelo em estrela da PL04 (CVDA), com os acrescentos do enableIT marcados com ★.
-- O diagrama e a explicação estão em docs/modelo-dados.md.
-- O PostgreSQL corre este ficheiro no primeiro arranque (volume vazio), antes do 02_seed.sql.

-- ============================================================
-- dim_utilizador: colaboradores, técnicos e administradores
-- ============================================================
CREATE TABLE dim_utilizador (
    id_utilizador       VARCHAR(10)  PRIMARY KEY,
    nome                VARCHAR(100) NOT NULL,
    -- O email guarda-se em minúsculas, para o login não depender de maiúsculas.
    email               VARCHAR(150) NOT NULL UNIQUE CHECK (email = lower(email)),
    departamento        VARCHAR(80)  NOT NULL,
    -- Responsável = quem tem pessoas a cargo (aprova os pedidos delas).
    perfil              VARCHAR(20)  NOT NULL CHECK (perfil IN ('Colaborador', 'Responsável', 'Técnico', 'Administrador')),
    -- Ninguém é o seu próprio responsável (senão aprovava os seus pedidos, RNG02).
    id_responsavel      VARCHAR(10)  REFERENCES dim_utilizador (id_utilizador)
                                     CHECK (id_responsavel <> id_utilizador),
    palavra_passe_hash  VARCHAR(100) NOT NULL  -- ★ M4
);

COMMENT ON TABLE dim_utilizador IS 'Utilizadores da aplicação. Uma só tabela, ligada à fact_pedido como colaborador, responsável, técnico e autor.';
COMMENT ON COLUMN dim_utilizador.id_utilizador IS 'Código interno (ex.: U001).';
COMMENT ON COLUMN dim_utilizador.nome IS 'Nome completo.';
COMMENT ON COLUMN dim_utilizador.email IS 'Email da empresa (ex.: ana.silva@empresa.pt), guardado em minúsculas.';
COMMENT ON COLUMN dim_utilizador.departamento IS 'Departamento (ex.: Contabilidade).';
COMMENT ON COLUMN dim_utilizador.perfil IS 'Colaborador, Responsável (tem pessoas a cargo), Técnico ou Administrador.';
COMMENT ON COLUMN dim_utilizador.id_responsavel IS 'Responsável atual. Só o topo da hierarquia (aprovador designado) fica vazio.';
COMMENT ON COLUMN dim_utilizador.palavra_passe_hash IS '★ Hash bcrypt da palavra-passe (nunca a palavra-passe em claro).';

-- ============================================================
-- dim_software: programas que se podem pedir
-- ============================================================
CREATE TABLE dim_software (
    id_software       VARCHAR(10)  PRIMARY KEY,
    nome              VARCHAR(100) NOT NULL,
    descricao         TEXT,
    fabricante        VARCHAR(80)  NOT NULL,
    versao            VARCHAR(30),
    requer_licenca    BOOLEAN      NOT NULL,
    disponivel        BOOLEAN      NOT NULL,
    requer_aprovacao  BOOLEAN      NOT NULL DEFAULT false  -- ★ M5
);

COMMENT ON TABLE dim_software IS 'Catálogo de software.';
COMMENT ON COLUMN dim_software.id_software IS 'Código do software (ex.: SW003).';
COMMENT ON COLUMN dim_software.nome IS 'Nome do programa (ex.: Power BI Pro).';
COMMENT ON COLUMN dim_software.descricao IS 'Para que serve.';
COMMENT ON COLUMN dim_software.fabricante IS 'Fabricante (ex.: Microsoft).';
COMMENT ON COLUMN dim_software.versao IS 'Versão (ex.: 2.137).';
COMMENT ON COLUMN dim_software.requer_licenca IS 'Precisa de chave por utilizador?';
COMMENT ON COLUMN dim_software.disponivel IS 'Aparece na lista para novos pedidos?';
COMMENT ON COLUMN dim_software.requer_aprovacao IS '★ Se sim, o pedido precisa de aprovação do responsável (RNG01).';

-- ============================================================
-- dim_licenca: uma linha por chave
-- ============================================================
-- As chaves criadas na administração tiram o número desta sequência (L0100, L0101...).
-- As dos dados de teste (L0010 a L0051) têm o id escrito à mão.
CREATE SEQUENCE seq_id_licenca START WITH 100;

COMMENT ON SEQUENCE seq_id_licenca IS 'Número das chaves novas (começa em 100: L0100).';

CREATE TABLE dim_licenca (
    id_licenca         VARCHAR(10)  PRIMARY KEY DEFAULT ('L' || lpad(nextval('seq_id_licenca')::text, 4, '0')),
    id_software        VARCHAR(10)  NOT NULL REFERENCES dim_software (id_software),
    codigo             VARCHAR(100) NOT NULL UNIQUE,
    -- Ativa, Expirada, ou Revogada (RNG08: nunca volta a ser entregue).
    -- Se a licença está ocupada não se guarda: vê-se nos pedidos.
    estado             VARCHAR(10)  NOT NULL CHECK (estado IN ('Ativa', 'Expirada', 'Revogada')),
    data_fim_validade  DATE         NOT NULL
);

COMMENT ON TABLE dim_licenca IS 'Licenças de software: uma linha por chave.';
COMMENT ON COLUMN dim_licenca.id_licenca IS 'Código da licença (ex.: L0042). As chaves novas recebem-no da seq_id_licenca.';
COMMENT ON COLUMN dim_licenca.id_software IS 'Programa da licença.';
COMMENT ON COLUMN dim_licenca.codigo IS 'A chave dada pelo fabricante (fictícia nos dados de teste).';
COMMENT ON COLUMN dim_licenca.estado IS 'Ativa, Expirada ou Revogada (uma chave revogada nunca volta a ser entregue). Se está ocupada vê-se nos pedidos.';
COMMENT ON COLUMN dim_licenca.data_fim_validade IS 'Até quando a licença é válida.';

-- ============================================================
-- dim_data: uma linha por dia (preenchida no 02_seed.sql)
-- ============================================================
CREATE TABLE dim_data (
    data        DATE        PRIMARY KEY,
    dia_semana  VARCHAR(15) NOT NULL,
    mes         SMALLINT    NOT NULL CHECK (mes BETWEEN 1 AND 12),
    trimestre   VARCHAR(2)  NOT NULL CHECK (trimestre IN ('T1', 'T2', 'T3', 'T4')),
    ano         SMALLINT    NOT NULL
);

COMMENT ON TABLE dim_data IS 'Calendário: uma linha por dia, de 2025-01-01 a 2030-12-31.';
COMMENT ON COLUMN dim_data.data IS 'Dia.';
COMMENT ON COLUMN dim_data.dia_semana IS 'Dia da semana em português (ex.: quinta-feira).';
COMMENT ON COLUMN dim_data.mes IS 'Mês, de 1 a 12.';
COMMENT ON COLUMN dim_data.trimestre IS 'Trimestre, de T1 a T4.';
COMMENT ON COLUMN dim_data.ano IS 'Ano (ex.: 2026).';

-- ============================================================
-- dim_motivo_recusa: motivos de recusa e de revogação
-- ============================================================
CREATE TABLE dim_motivo_recusa (
    id_motivo_recusa  VARCHAR(10)  PRIMARY KEY,
    motivo            VARCHAR(150) NOT NULL,
    categoria         VARCHAR(40)  NOT NULL
);

COMMENT ON TABLE dim_motivo_recusa IS 'Motivos de recusa e de revogação (a revogação reaproveita esta tabela, ★ M7).';
COMMENT ON COLUMN dim_motivo_recusa.id_motivo_recusa IS 'Código do motivo (ex.: M03).';
COMMENT ON COLUMN dim_motivo_recusa.motivo IS 'Texto do motivo.';
COMMENT ON COLUMN dim_motivo_recusa.categoria IS 'Ex.: Regra automática, Revogação, Segurança, Custo/licenças, Sem justificação, Alternativa existente.';

-- ============================================================
-- fact_pedido: tabela de factos, 1 linha = 1 alteração de um pedido
-- ============================================================
-- Números dos pedidos novos. Os pedidos dos dados de teste (1024 a 1030) ficam abaixo de 1100.
CREATE SEQUENCE seq_id_pedido START WITH 1100;

COMMENT ON SEQUENCE seq_id_pedido IS 'Número dos pedidos novos (começa em 1100).';

CREATE TABLE fact_pedido (
    id_registo        BIGSERIAL    PRIMARY KEY,
    id_pedido         INTEGER      NOT NULL,
    timestamp         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    -- ★ M3: o dia do timestamp, na hora de Lisboa. Por omissão é calculado do mesmo now() do timestamp,
    -- e o CHECK no fim da tabela garante que os dois batem sempre certo, mesmo quando se escrevem à mão.
    data              DATE         NOT NULL DEFAULT ((now() AT TIME ZONE 'Europe/Lisbon')::date)
                                   REFERENCES dim_data (data),
    id_colaborador    VARCHAR(10)  NOT NULL REFERENCES dim_utilizador (id_utilizador),
    id_responsavel    VARCHAR(10)  REFERENCES dim_utilizador (id_utilizador),
    id_tecnico        VARCHAR(10)  REFERENCES dim_utilizador (id_utilizador),
    id_software       VARCHAR(10)  NOT NULL REFERENCES dim_software (id_software),
    id_licenca        VARCHAR(10)  REFERENCES dim_licenca (id_licenca),
    id_motivo_recusa  VARCHAR(10)  REFERENCES dim_motivo_recusa (id_motivo_recusa),
    id_autor          VARCHAR(10)  NOT NULL REFERENCES dim_utilizador (id_utilizador),  -- ★ M1
    tipo              VARCHAR(12)  NOT NULL CHECK (tipo IN ('Instalação', 'Ativação')),
    comentario        TEXT,
    urgencia          VARCHAR(5)   CHECK (urgencia IN ('baixa', 'média', 'alta')),
    prioridade        VARCHAR(5)   CHECK (prioridade IN ('baixa', 'média', 'alta')),
    estado            VARCHAR(25)  NOT NULL CHECK (estado IN (
                          'Pendente de aprovação', 'Aprovado', 'Rejeitado',
                          'Em execução', 'Concluído', 'Revogado'  -- ★ M2: Revogado
                      )),
    UNIQUE (id_pedido, timestamp),
    CHECK (data = (timestamp AT TIME ZONE 'Europe/Lisbon')::date)
);

COMMENT ON TABLE fact_pedido IS 'Tabela de factos: 1 linha = 1 alteração de um pedido. Só recebe INSERT (RNF03). O estado atual está na vista v_pedido_atual.';
COMMENT ON COLUMN fact_pedido.id_registo IS 'Identificador de cada linha.';
COMMENT ON COLUMN fact_pedido.id_pedido IS 'Número do pedido; repete-se em todas as linhas do pedido. Pedidos novos usam seq_id_pedido.';
COMMENT ON COLUMN fact_pedido.timestamp IS 'Data e hora exata da alteração.';
COMMENT ON COLUMN fact_pedido.data IS '★ O dia do timestamp (hora de Lisboa); é a ligação à dim_data. Um CHECK garante que bate com o timestamp.';
COMMENT ON COLUMN fact_pedido.id_colaborador IS 'Dono do pedido.';
COMMENT ON COLUMN fact_pedido.id_responsavel IS 'Responsável do colaborador na altura do pedido.';
COMMENT ON COLUMN fact_pedido.id_tecnico IS 'Técnico que assumiu o pedido e entregou a chave (ou instalou o software).';
COMMENT ON COLUMN fact_pedido.id_software IS 'Programa pedido.';
COMMENT ON COLUMN fact_pedido.id_licenca IS 'Chave entregue (também na linha da revogação, para se saber qual foi); vazio enquanto não há chave e nas instalações.';
COMMENT ON COLUMN fact_pedido.id_motivo_recusa IS 'Motivo da recusa ou da revogação.';
COMMENT ON COLUMN fact_pedido.id_autor IS '★ Quem fez esta alteração (o colaborador ao pedir, o aprovador ao aprovar ou rejeitar, o administrador ao revogar).';
COMMENT ON COLUMN fact_pedido.tipo IS 'Instalação ou Ativação. Pedir chave = Ativação.';
COMMENT ON COLUMN fact_pedido.comentario IS 'Na criação, a justificação; na revogação, detalhes do motivo.';
COMMENT ON COLUMN fact_pedido.urgencia IS 'baixa, média ou alta. Não se usa no fluxo principal.';
COMMENT ON COLUMN fact_pedido.prioridade IS 'baixa, média ou alta. Não se usa no fluxo principal.';
COMMENT ON COLUMN fact_pedido.estado IS 'Pendente de aprovação, Aprovado, Rejeitado, Em execução, Concluído ou ★ Revogado.';

-- Índices para as consultas mais frequentes: histórico de um pedido, pedidos de um colaborador
-- e «esta licença está em uso?».
CREATE INDEX idx_fact_pedido_pedido_timestamp ON fact_pedido (id_pedido, timestamp DESC);
CREATE INDEX idx_fact_pedido_colaborador ON fact_pedido (id_colaborador);
CREATE INDEX idx_fact_pedido_licenca ON fact_pedido (id_licenca);

-- RNF03: a fact_pedido só recebe INSERT. A própria base de dados recusa UPDATE, DELETE e TRUNCATE,
-- para o histórico nunca poder ser alterado nem apagado, mesmo por engano no código.
CREATE FUNCTION recusar_alteracao_fact_pedido() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'RNF03: a fact_pedido só aceita INSERT (o histórico não se altera nem se apaga).';
END;
$$;

COMMENT ON FUNCTION recusar_alteracao_fact_pedido() IS 'RNF03: dá erro em qualquer UPDATE, DELETE ou TRUNCATE na fact_pedido.';

CREATE TRIGGER trg_fact_pedido_so_insert
    BEFORE UPDATE OR DELETE ON fact_pedido
    FOR EACH ROW EXECUTE FUNCTION recusar_alteracao_fact_pedido();

-- O TRUNCATE apaga a tabela toda sem passar pelo DELETE, por isso tem um trigger próprio (por instrução).
CREATE TRIGGER trg_fact_pedido_sem_truncate
    BEFORE TRUNCATE ON fact_pedido
    FOR EACH STATEMENT EXECUTE FUNCTION recusar_alteracao_fact_pedido();

-- ============================================================
-- v_pedido_atual: o estado atual de cada pedido
-- ============================================================
-- A linha mais recente de cada pedido (maior timestamp; em empate, maior id_registo).
-- As regras e os ecrãs leem desta vista, para não repetir esta lógica.
CREATE VIEW v_pedido_atual AS
SELECT DISTINCT ON (id_pedido) *
FROM fact_pedido
ORDER BY id_pedido, timestamp DESC, id_registo DESC;

COMMENT ON VIEW v_pedido_atual IS 'Estado atual de cada pedido: a sua linha mais recente na fact_pedido.';
