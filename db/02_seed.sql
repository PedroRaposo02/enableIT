-- Dados de teste do enableIT (camada de dados).
-- São dados fictícios, pensados para o guião de demonstração (docs/sobre-o-projeto.md).
-- O PostgreSQL corre este ficheiro no primeiro arranque, depois do 01_schema.sql.

-- pgcrypto: dá a função crypt(), que gera hashes bcrypt compatíveis com a biblioteca bcrypt do Python.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================================
-- dim_data: um dia por linha, de 2025-01-01 a 2030-12-31
-- ============================================================
-- isodow: 1 = segunda-feira ... 7 = domingo. Os nomes ficam em português, sem depender da língua do servidor.
INSERT INTO dim_data (data, dia_semana, mes, trimestre, ano)
SELECT
    dia::date,
    (ARRAY['segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira',
           'sexta-feira', 'sábado', 'domingo'])[extract(isodow FROM dia)::int],
    extract(month FROM dia)::smallint,
    'T' || extract(quarter FROM dia)::int,
    extract(year FROM dia)::smallint
FROM generate_series(date '2025-01-01', date '2030-12-31', interval '1 day') AS dia;

-- ============================================================
-- dim_utilizador
-- ============================================================
-- Palavra-passe de todos os utilizadores de teste: Demo1234! (guardada só em hash bcrypt).
-- A ordem conta: o responsável tem de existir antes dos colaboradores que dependem dele.
INSERT INTO dim_utilizador (id_utilizador, nome, email, departamento, perfil, id_responsavel, palavra_passe_hash) VALUES
    -- Topo da hierarquia: aprovadora designada, sem responsável.
    ('U020', 'Helena Reis',    'helena.reis@empresa.pt',    'Direção',       'Responsável',   NULL,   crypt('Demo1234!', gen_salt('bf'))),
    -- Responsáveis das equipas.
    ('U010', 'Rui Costa',      'rui.costa@empresa.pt',      'Contabilidade', 'Responsável',   'U020', crypt('Demo1234!', gen_salt('bf'))),
    ('U011', 'Sara Nunes',     'sara.nunes@empresa.pt',     'Marketing',     'Responsável',   'U020', crypt('Demo1234!', gen_salt('bf'))),
    -- Suporte IT.
    ('U030', 'Pedro Santos',   'pedro.santos@empresa.pt',   'Suporte IT',    'Técnico',       'U020', crypt('Demo1234!', gen_salt('bf'))),
    ('U040', 'Marta Pinto',    'marta.pinto@empresa.pt',    'Suporte IT',    'Administrador', 'U020', crypt('Demo1234!', gen_salt('bf'))),
    -- Colaboradores.
    ('U001', 'Ana Silva',      'ana.silva@empresa.pt',      'Contabilidade', 'Colaborador',   'U010', crypt('Demo1234!', gen_salt('bf'))),
    ('U002', 'Bruno Lopes',    'bruno.lopes@empresa.pt',    'Contabilidade', 'Colaborador',   'U010', crypt('Demo1234!', gen_salt('bf'))),
    ('U003', 'Carla Mendes',   'carla.mendes@empresa.pt',   'Marketing',     'Colaborador',   'U011', crypt('Demo1234!', gen_salt('bf'))),
    ('U004', 'Diogo Ferreira', 'diogo.ferreira@empresa.pt', 'Marketing',     'Colaborador',   'U011', crypt('Demo1234!', gen_salt('bf')));

-- Contas de teste, uma por papel, para experimentar a aplicação sem mexer nas pessoas do guião.
-- O «Responsável Teste» está no topo (sem superior); os outros três respondem a ele.
INSERT INTO dim_utilizador (id_utilizador, nome, email, departamento, perfil, id_responsavel, palavra_passe_hash) VALUES
    ('U102', 'Responsável Teste', 'responsavel@empresa.pt', 'Testes', 'Responsável',   NULL,   crypt('Demo1234!', gen_salt('bf'))),
    ('U101', 'Admin Teste',       'admin@empresa.pt',       'Testes', 'Administrador', 'U102', crypt('Demo1234!', gen_salt('bf'))),
    ('U103', 'Colaborador Teste', 'colaborador@empresa.pt', 'Testes', 'Colaborador',   'U102', crypt('Demo1234!', gen_salt('bf'))),
    ('U104', 'Técnico Teste',     'tecnico@empresa.pt',     'Testes', 'Técnico',       'U102', crypt('Demo1234!', gen_salt('bf')));

-- ============================================================
-- dim_software
-- ============================================================
-- SW006 não precisa de chave (RNG09: «não precisa de chave»); SW007 está indisponível.
-- RNG01: todo o software com licença precisa de aprovação do responsável.
INSERT INTO dim_software (id_software, nome, fabricante, versao, requer_licenca, disponivel, requer_aprovacao) VALUES
    ('SW001', 'SAP GUI',                    'SAP',       '7.70',   true,  true,  true),
    ('SW002', 'Adobe Acrobat Pro',          'Adobe',     '2025',   true,  true,  true),
    ('SW003', 'Power BI Pro',               'Microsoft', '2.137',  true,  true,  true),
    ('SW004', 'Visual Studio Professional', 'Microsoft', '2022',   true,  true,  true),
    ('SW005', 'PyCharm Professional',       'JetBrains', '2025.3', true,  true,  true),
    ('SW006', 'Notepad++',                  'Don Ho',    '8.8',    false, true,  false),
    ('SW007', 'AutoCAD',                    'Autodesk',  '2026',   true,  false, true);

-- ============================================================
-- dim_licenca (códigos fictícios, formato XXXXX-XXXXX-XXXXX-XXXXX)
-- ============================================================
-- Quem tem cada chave não se guarda aqui: vê-se nos pedidos (fact_pedido, mais abaixo).
INSERT INTO dim_licenca (id_licenca, id_software, codigo, estado, data_fim_validade) VALUES
    -- SAP GUI: as duas em uso (Rui e Bruno), para demonstrar «sem chaves disponíveis».
    ('L0010', 'SW001', 'HWGQ4-96RAF-HUG6A-9WP3S', 'Ativa',    '2027-12-31'),
    ('L0011', 'SW001', 'YY2EX-FUU7K-VBZZ7-5F39H', 'Ativa',    '2027-12-31'),
    -- Adobe Acrobat Pro: L0020 em uso (Ana), L0021 livre, L0022 expirada.
    ('L0020', 'SW002', '593S4-8BQJD-G58K8-QH78S', 'Ativa',    '2027-12-31'),
    ('L0021', 'SW002', '3V835-NUTAC-K79ZN-S9795', 'Ativa',    '2027-12-31'),
    ('L0022', 'SW002', 'CUW7G-6S6M5-8ET9Z-GN4K6', 'Expirada', '2025-12-31'),
    -- Visual Studio: L0030 em uso (Diogo), L0031 a L0033 livres.
    ('L0030', 'SW004', 'AFA6F-NRHCT-YKAW9-JQ8JU', 'Ativa',    '2027-12-31'),
    ('L0031', 'SW004', 'F4LJV-42KN2-AG2ED-YYBB8', 'Ativa',    '2027-12-31'),
    ('L0032', 'SW004', 'WV6WH-97LKP-5X7QE-3CNMC', 'Ativa',    '2027-12-31'),
    ('L0033', 'SW004', 'D6N8B-JPJLM-2T54F-2VMYM', 'Ativa',    '2027-12-31'),
    -- Power BI Pro: L0042 em uso pela Ana (pedido 1024, o exemplo de todo o CVDA).
    ('L0040', 'SW003', 'S794U-7MW86-HTGPQ-AF7X4', 'Ativa',    '2027-12-31'),
    ('L0041', 'SW003', 'MBYLY-PHTPU-TJGSG-5LGDY', 'Ativa',    '2027-12-31'),
    ('L0042', 'SW003', 'MGWTE-UWLSS-EA4S4-ADGRB', 'Ativa',    '2027-12-31'),
    ('L0043', 'SW003', 'VHGYW-7C3WP-75HZS-2UYD5', 'Ativa',    '2027-12-31'),
    ('L0044', 'SW003', 'BUXUH-V4WBX-NDHLH-HCJYV', 'Ativa',    '2027-12-31'),
    -- PyCharm: L0050 revogada à Carla (nunca volta a ser entregue) e L0051 livre.
    ('L0050', 'SW005', 'B5JY4-22R4Q-JMB3S-KQBBT', 'Revogada', '2027-12-31'),
    ('L0051', 'SW005', '84SWJ-FMCSX-WDAR8-DQK3Z', 'Ativa',    '2027-12-31');

-- ============================================================
-- dim_motivo_recusa
-- ============================================================
INSERT INTO dim_motivo_recusa (id_motivo_recusa, motivo, categoria) VALUES
    -- Recusas automáticas das regras do UC02 (RNG06, RNG04, RNG05, RNG09).
    ('M01', 'Limite de pedidos à espera de aprovação atingido', 'Regra automática'),
    ('M02', 'Já tem uma chave ou um pedido em aberto deste software', 'Regra automática'),
    ('M03', 'Sem chaves disponíveis para este software',      'Regra automática'),
    ('M04', 'Software indisponível ou sem chave',             'Regra automática'),
    -- Revogação pelo administrador (UC11, RNG08).
    ('M10', 'Colaborador saiu da empresa',                    'Revogação'),
    ('M11', 'Já não precisa do software',                     'Revogação'),
    ('M12', 'Uso indevido da chave',                          'Revogação'),
    ('M13', 'Chave comprometida',                             'Revogação'),
    -- Rejeição pelo aprovador (RNG03).
    ('M20', 'Sem justificação suficiente',                    'Sem justificação'),
    ('M21', 'Já existe alternativa aprovada',                 'Alternativa existente'),
    ('M22', 'Custo elevado',                                  'Custo/licenças'),
    ('M23', 'Risco de segurança',                             'Segurança');

-- ============================================================
-- fact_pedido: histórico inicial (novembro de 2026)
-- ============================================================
-- Cada pedido entregue passa por quatro linhas:
--   1) «Pendente de aprovação»: o colaborador pede (o comentário é a justificação);
--   2) «Aprovado»: o responsável aprova;
--   3) «Em execução»: um técnico assume o pedido (id_tecnico);
--   4) «Concluído»: o técnico entrega a chave (id_licenca).
-- O id_responsavel é o responsável do colaborador na altura do pedido.
INSERT INTO fact_pedido
    (id_pedido, timestamp, data, id_colaborador, id_responsavel, id_tecnico, id_software, id_licenca,
     id_motivo_recusa, id_autor, tipo, comentario, estado)
VALUES
    -- 1024: Ana pede o Power BI; o Rui aprova; o Pedro (técnico) entrega a L0042.
    (1024, '2026-11-03 09:15:00+00', '2026-11-03', 'U001', 'U010', NULL,   'SW003', NULL,    NULL, 'U001', 'Ativação', 'Relatórios mensais de contabilidade.', 'Pendente de aprovação'),
    (1024, '2026-11-03 11:40:00+00', '2026-11-03', 'U001', 'U010', NULL,   'SW003', NULL,    NULL, 'U010', 'Ativação', NULL, 'Aprovado'),
    (1024, '2026-11-03 14:05:00+00', '2026-11-03', 'U001', 'U010', 'U030', 'SW003', NULL,    NULL, 'U030', 'Ativação', NULL, 'Em execução'),
    (1024, '2026-11-03 14:20:00+00', '2026-11-03', 'U001', 'U010', 'U030', 'SW003', 'L0042', NULL, 'U030', 'Ativação', NULL, 'Concluído'),
    -- 1025: o Rui (responsável) pede o SAP GUI; aprova a superior dele, a Helena (RNG02).
    (1025, '2026-11-04 10:02:00+00', '2026-11-04', 'U010', 'U020', NULL,   'SW001', NULL,    NULL, 'U010', 'Ativação', 'Fecho de contas no SAP.', 'Pendente de aprovação'),
    (1025, '2026-11-04 15:20:00+00', '2026-11-04', 'U010', 'U020', NULL,   'SW001', NULL,    NULL, 'U020', 'Ativação', NULL, 'Aprovado'),
    (1025, '2026-11-05 09:00:00+00', '2026-11-05', 'U010', 'U020', 'U030', 'SW001', NULL,    NULL, 'U030', 'Ativação', NULL, 'Em execução'),
    (1025, '2026-11-05 09:10:00+00', '2026-11-05', 'U010', 'U020', 'U030', 'SW001', 'L0010', NULL, 'U030', 'Ativação', NULL, 'Concluído'),
    -- 1026: Bruno pede o SAP GUI; o Rui aprova; o Pedro entrega a L0011.
    (1026, '2026-11-05 14:30:00+00', '2026-11-05', 'U002', 'U010', NULL,   'SW001', NULL,    NULL, 'U002', 'Ativação', 'Lançamentos contabilísticos.', 'Pendente de aprovação'),
    (1026, '2026-11-06 09:05:00+00', '2026-11-06', 'U002', 'U010', NULL,   'SW001', NULL,    NULL, 'U010', 'Ativação', NULL, 'Aprovado'),
    (1026, '2026-11-06 10:30:00+00', '2026-11-06', 'U002', 'U010', 'U030', 'SW001', NULL,    NULL, 'U030', 'Ativação', NULL, 'Em execução'),
    (1026, '2026-11-06 10:45:00+00', '2026-11-06', 'U002', 'U010', 'U030', 'SW001', 'L0011', NULL, 'U030', 'Ativação', NULL, 'Concluído'),
    -- 1027: Ana pede o Acrobat; o Rui aprova; o Pedro entrega a L0020.
    (1027, '2026-11-06 11:45:00+00', '2026-11-06', 'U001', 'U010', NULL,   'SW002', NULL,    NULL, 'U001', 'Ativação', 'Assinar e editar faturas em PDF.', 'Pendente de aprovação'),
    (1027, '2026-11-06 16:10:00+00', '2026-11-06', 'U001', 'U010', NULL,   'SW002', NULL,    NULL, 'U010', 'Ativação', NULL, 'Aprovado'),
    (1027, '2026-11-07 09:30:00+00', '2026-11-07', 'U001', 'U010', 'U030', 'SW002', NULL,    NULL, 'U030', 'Ativação', NULL, 'Em execução'),
    (1027, '2026-11-07 09:40:00+00', '2026-11-07', 'U001', 'U010', 'U030', 'SW002', 'L0020', NULL, 'U030', 'Ativação', NULL, 'Concluído'),
    -- 1028: Diogo pede o Visual Studio; a Sara aprova; o Pedro entrega a L0030.
    (1028, '2026-11-10 09:20:00+00', '2026-11-10', 'U004', 'U011', NULL,   'SW004', NULL,    NULL, 'U004', 'Ativação', 'Manutenção da ferramenta interna de campanhas.', 'Pendente de aprovação'),
    (1028, '2026-11-10 10:00:00+00', '2026-11-10', 'U004', 'U011', NULL,   'SW004', NULL,    NULL, 'U011', 'Ativação', NULL, 'Aprovado'),
    (1028, '2026-11-10 11:15:00+00', '2026-11-10', 'U004', 'U011', 'U030', 'SW004', NULL,    NULL, 'U030', 'Ativação', NULL, 'Em execução'),
    (1028, '2026-11-10 11:30:00+00', '2026-11-10', 'U004', 'U011', 'U030', 'SW004', 'L0030', NULL, 'U030', 'Ativação', NULL, 'Concluído'),
    -- 1029: Carla pede o PyCharm; a Sara aprova; o Pedro entrega a L0050; a Marta revoga (M11) e a L0050 fica revogada.
    (1029, '2026-11-12 16:05:00+00', '2026-11-12', 'U003', 'U011', NULL,   'SW005', NULL,    NULL,  'U003', 'Ativação', 'Scripts de análise de dados de campanhas.', 'Pendente de aprovação'),
    (1029, '2026-11-13 08:50:00+00', '2026-11-13', 'U003', 'U011', NULL,   'SW005', NULL,    NULL,  'U011', 'Ativação', NULL, 'Aprovado'),
    (1029, '2026-11-13 10:00:00+00', '2026-11-13', 'U003', 'U011', 'U030', 'SW005', NULL,    NULL,  'U030', 'Ativação', NULL, 'Em execução'),
    (1029, '2026-11-13 10:10:00+00', '2026-11-13', 'U003', 'U011', 'U030', 'SW005', 'L0050', NULL,  'U030', 'Ativação', NULL, 'Concluído'),
    (1029, '2026-11-20 10:00:00+00', '2026-11-20', 'U003', 'U011', 'U030', 'SW005', 'L0050', 'M11', 'U040', 'Ativação', 'Projeto de análise terminado.', 'Revogado'),
    -- 1030: Carla pede o SAP GUI; a Sara aprova; o Pedro assume, mas não há chaves livres (RNG05, M03).
    (1030, '2026-11-24 15:10:00+00', '2026-11-24', 'U003', 'U011', NULL,   'SW001', NULL,    NULL,  'U003', 'Ativação', 'Consultar dados de clientes no SAP.', 'Pendente de aprovação'),
    (1030, '2026-11-24 17:00:00+00', '2026-11-24', 'U003', 'U011', NULL,   'SW001', NULL,    NULL,  'U011', 'Ativação', NULL, 'Aprovado'),
    (1030, '2026-11-25 09:00:00+00', '2026-11-25', 'U003', 'U011', 'U030', 'SW001', NULL,    NULL,  'U030', 'Ativação', NULL, 'Em execução'),
    (1030, '2026-11-25 09:05:00+00', '2026-11-25', 'U003', 'U011', 'U030', 'SW001', NULL,    'M03', 'U030', 'Ativação', NULL, 'Rejeitado');
