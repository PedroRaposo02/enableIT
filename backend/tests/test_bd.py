"""Testes de sanidade da base de dados (camada de dados).

Confirmam que o esquema (db/01_schema.sql) e os dados de teste (db/02_seed.sql)
batem certo com o modelo de dados (docs/modelo-dados.md).
Estes testes escrevem SQL diretamente porque testam a própria base de dados;
o código da aplicação continua a ter SQL só no repositorio.py.
"""

from zoneinfo import ZoneInfo

import psycopg
import pytest
from psycopg import sql

# --- Contagens dos dados de teste (secção 8) ---


@pytest.mark.parametrize(
    ("tabela", "total_esperado"),
    [
        ("dim_utilizador", 13),  # 9 do guião + 4 contas de teste
        ("dim_software", 7),
        ("dim_licenca", 16),
        ("dim_motivo_recusa", 12),
        ("fact_pedido", 29),  # 7 pedidos de 4 passos (pedido, aprovação, técnico, fim) + a revogação do 1029
    ],
)
def test_seed_tem_as_contagens_da_seccao_8(consultar, tabela, total_esperado):
    # O nome de uma tabela não pode ir como parâmetro %s: usa-se sql.Identifier, que o põe entre aspas.
    consulta = sql.SQL("SELECT count(*) FROM {}").format(sql.Identifier(tabela))
    [(total,)] = consultar(consulta)
    assert total == total_esperado


def test_rng01_todo_o_software_com_licenca_requer_aprovacao(consultar):
    assert consultar("SELECT id_software FROM dim_software WHERE requer_licenca AND NOT requer_aprovacao") == []


def test_dim_data_tem_um_dia_por_linha_de_2025_a_2030(consultar):
    [(total, primeiro, ultimo)] = consultar("SELECT count(*), min(data), max(data) FROM dim_data")
    assert total == 2191  # 6 anos, com 2028 bissexto
    assert str(primeiro) == "2025-01-01"
    assert str(ultimo) == "2030-12-31"


def test_dim_data_tem_os_dias_da_semana_em_portugues(consultar):
    [(dia_semana, mes, trimestre, ano)] = consultar(
        "SELECT dia_semana, mes, trimestre, ano FROM dim_data WHERE data = '2026-11-26'"
    )
    assert (dia_semana, mes, trimestre, ano) == ("quinta-feira", 11, "T4", 2026)


def test_palavras_passe_estao_em_hash_bcrypt_e_nunca_em_claro(consultar):
    linhas = consultar("SELECT palavra_passe_hash FROM dim_utilizador")
    for (hash_guardado,) in linhas:
        assert hash_guardado.startswith("$2")  # prefixo dos hashes bcrypt
        assert hash_guardado != "Demo1234!"


def test_hash_do_seed_confirma_a_palavra_passe_de_teste(consultar):
    [(certa,)] = consultar(
        "SELECT palavra_passe_hash = crypt('Demo1234!', palavra_passe_hash) "
        "FROM dim_utilizador WHERE email = 'ana.silva@empresa.pt'"
    )
    assert certa is True


# --- Vista v_pedido_atual (secção 6.2) ---


def test_vista_devolve_uma_linha_por_pedido(consultar):
    [(linhas, pedidos)] = consultar(
        "SELECT count(*), count(DISTINCT id_pedido) FROM v_pedido_atual"
    )
    assert linhas == pedidos == 7


def test_vista_mostra_a_linha_mais_recente_do_pedido(consultar):
    # O pedido 1029 foi concluído e depois revogado: o estado atual é o da revogação.
    [(estado, id_licenca, id_motivo, id_autor)] = consultar(
        "SELECT estado, id_licenca, id_motivo_recusa, id_autor "
        "FROM v_pedido_atual WHERE id_pedido = 1029"
    )
    assert (estado, id_licenca, id_motivo, id_autor) == ("Revogado", "L0050", "M11", "U040")


# --- Estado inicial dos dados de teste ---


def test_ana_tem_duas_chaves_ativas(consultar):
    linhas = consultar(
        "SELECT id_software FROM v_pedido_atual "
        "WHERE id_colaborador = 'U001' AND estado = 'Concluído' AND id_licenca IS NOT NULL "
        "ORDER BY id_software"
    )
    assert linhas == [("SW002",), ("SW003",)]  # Acrobat e Power BI


# Chave livre (glossário): licença Ativa, dentro da validade e sem pedido ativo.
SQL_LICENCAS_LIVRES = """
    SELECT l.id_licenca
    FROM dim_licenca l
    WHERE l.id_software = %s
      AND l.estado = 'Ativa'
      AND l.data_fim_validade >= current_date
      AND NOT EXISTS (
          SELECT 1 FROM v_pedido_atual p
          WHERE p.id_licenca = l.id_licenca AND p.estado = 'Concluído'
      )
    ORDER BY l.id_licenca
"""


def test_sap_gui_nao_tem_chaves_livres(consultar):
    assert consultar(SQL_LICENCAS_LIVRES, ("SW001",)) == []


def test_rng08_a_l0050_revogada_nao_volta_a_estar_livre(consultar):
    assert consultar(SQL_LICENCAS_LIVRES, ("SW005",)) == [("L0051",)]
    assert consultar("SELECT estado FROM dim_licenca WHERE id_licenca = 'L0050'") == [("Revogada",)]


def test_quem_tem_pessoas_a_cargo_tem_o_perfil_responsavel(consultar):
    linhas = consultar(
        "SELECT DISTINCT r.id_utilizador, r.perfil FROM dim_utilizador u "
        "JOIN dim_utilizador r ON r.id_utilizador = u.id_responsavel ORDER BY 1"
    )
    assert linhas == [("U010", "Responsável"), ("U011", "Responsável"), ("U020", "Responsável"), ("U102", "Responsável")]


def test_acrobat_so_tem_a_l0021_livre_porque_a_l0022_expirou(consultar):
    assert consultar(SQL_LICENCAS_LIVRES, ("SW002",)) == [("L0021",)]


# --- Restrições do esquema ---


def test_fk_invalida_e_recusada(bd_teste):
    with pytest.raises(psycopg.errors.ForeignKeyViolation):
        bd_teste.execute(
            "INSERT INTO fact_pedido (id_pedido, id_colaborador, id_software, id_autor, tipo, estado) "
            "VALUES (1, 'U999', 'SW001', 'U001', 'Ativação', 'Concluído')"
        )


def test_estado_fora_da_lista_e_recusado(bd_teste):
    with pytest.raises(psycopg.errors.CheckViolation):
        bd_teste.execute(
            "INSERT INTO fact_pedido (id_pedido, id_colaborador, id_software, id_autor, tipo, estado) "
            "VALUES (1, 'U001', 'SW001', 'U001', 'Ativação', 'Inventado')"
        )


def test_email_tem_de_estar_em_minusculas(bd_teste):
    with pytest.raises(psycopg.errors.CheckViolation):
        bd_teste.execute(
            "INSERT INTO dim_utilizador (id_utilizador, nome, email, departamento, perfil, palavra_passe_hash) "
            "VALUES ('U999', 'Teste', 'Teste@empresa.pt', 'IT', 'Colaborador', 'x')"
        )


def test_mesmo_pedido_nao_pode_ter_duas_linhas_com_o_mesmo_timestamp(bd_teste):
    # UNIQUE (id_pedido, timestamp), como diz a PL04.
    with pytest.raises(psycopg.errors.UniqueViolation):
        bd_teste.execute(
            "INSERT INTO fact_pedido (id_pedido, timestamp, data, id_colaborador, id_software, id_autor, tipo, estado) "
            "SELECT id_pedido, timestamp, data, id_colaborador, id_software, id_autor, tipo, estado "
            "FROM fact_pedido WHERE id_pedido = 1024"
        )


def test_linha_nova_tem_data_e_timestamp_por_omissao_e_o_mesmo_dia(bd_teste):
    [(timestamp, data)] = bd_teste.execute(
        "INSERT INTO fact_pedido (id_pedido, id_colaborador, id_software, id_autor, tipo, estado) "
        "VALUES (nextval('seq_id_pedido'), 'U001', 'SW001', 'U001', 'Ativação', 'Rejeitado') "
        "RETURNING timestamp, data"
    ).fetchall()
    assert timestamp.astimezone(ZoneInfo("Europe/Lisbon")).date() == data  # o dia em Lisboa


def test_sequencia_de_pedidos_comeca_em_1100(consultar):
    [(proximo,)] = consultar("SELECT nextval('seq_id_pedido')")
    assert proximo == 1100


# --- RNF03: a fact_pedido só recebe INSERT ---


def test_rnf03_update_na_fact_pedido_e_recusado(bd_teste):
    with pytest.raises(psycopg.errors.RaiseException):
        bd_teste.execute("UPDATE fact_pedido SET estado = 'Concluído' WHERE id_pedido = 1030")


def test_rnf03_delete_na_fact_pedido_e_recusado(bd_teste):
    with pytest.raises(psycopg.errors.RaiseException):
        bd_teste.execute("DELETE FROM fact_pedido WHERE id_pedido = 1030")


def test_rnf03_truncate_na_fact_pedido_e_recusado(bd_teste):
    # TRUNCATE apaga tudo de uma vez sem passar pelo DELETE: também tem de ser recusado.
    with pytest.raises(psycopg.errors.RaiseException):
        bd_teste.execute("TRUNCATE fact_pedido")


# --- Coerência dos dados ---


def test_data_tem_de_ser_o_dia_do_timestamp(bd_teste):
    # A coluna data é a ligação à dim_data: tem de ser o dia do timestamp (hora de Lisboa).
    with pytest.raises(psycopg.errors.CheckViolation):
        bd_teste.execute(
            "INSERT INTO fact_pedido (id_pedido, timestamp, data, id_colaborador, id_software, id_autor, tipo, estado) "
            "VALUES (1, '2026-11-03 10:00:00+00', '2026-11-04', 'U001', 'SW001', 'U001', 'Ativação', 'Rejeitado')"
        )


def test_ninguem_e_o_seu_proprio_responsavel(bd_teste):
    with pytest.raises(psycopg.errors.CheckViolation):
        bd_teste.execute("UPDATE dim_utilizador SET id_responsavel = 'U001' WHERE id_utilizador = 'U001'")


def test_a_hierarquia_dos_dados_de_teste_nao_tem_ciclos(consultar):
    # Sobe a hierarquia a partir de cada pessoa; se houvesse um ciclo, voltava-se à mesma pessoa.
    ciclos = consultar(
        """
        WITH RECURSIVE acima (origem, atual, passos) AS (
            SELECT id_utilizador, id_responsavel, 1 FROM dim_utilizador WHERE id_responsavel IS NOT NULL
            UNION ALL
            SELECT a.origem, u.id_responsavel, a.passos + 1
            FROM acima a JOIN dim_utilizador u ON u.id_utilizador = a.atual
            WHERE u.id_responsavel IS NOT NULL AND a.passos < 20
        )
        SELECT DISTINCT origem FROM acima WHERE atual = origem
        """
    )
    assert ciclos == []
