"""Fixtures partilhadas pelos testes do backend (ferramenta de testes).

Os testes usam sempre a base de dados de testes `enableit_test`, nunca a `enableit`.
Antes de cada teste que pede a fixture `bd_teste`, a base de testes é apagada e
volta a ser criada com os mesmos scripts da aplicação (db/01_schema.sql e db/02_seed.sql).
Assim cada teste começa com os mesmos dados de teste, sem depender dos outros.
"""

from pathlib import Path

import pytest

from app import bd, config

# Pasta com os scripts SQL. No contentor do backend, o Dockerfile copia db/*.sql para /srv/db.
PASTA_SQL = Path(__file__).resolve().parent.parent / "db"

# Scripts que constroem a base de dados, pela mesma ordem do arranque do PostgreSQL.
SCRIPTS_BD = ["01_schema.sql", "02_seed.sql"]

NOME_BD_TESTES = "enableit_test"


@pytest.fixture(autouse=True)
def usar_bd_de_testes(monkeypatch):
    """Faz a aplicação ligar-se à base de testes em todos os testes.

    Muda `config.BD_NOME` só durante cada teste. O `bd.abrir_ligacao()` lê este
    valor sempre que abre uma ligação, por isso a API passa a usar a `enableit_test`.
    """
    monkeypatch.setattr(config, "BD_NOME", NOME_BD_TESTES)


def recriar_bd_de_testes() -> None:
    """Apaga tudo o que há na base de testes e corre os scripts de db/ outra vez.

    Raises:
        psycopg.Error: se algum script SQL tiver um erro.
    """
    # Ligação direta (fora do pool): o teste usa-a em autocommit, e não deve voltar ao pool assim.
    with bd.ligacao_direta() as ligacao:
        # Apagar o schema public apaga tabelas, vistas, sequências e a extensão pgcrypto.
        ligacao.execute("DROP SCHEMA public CASCADE")
        ligacao.execute("CREATE SCHEMA public")
        for nome_script in SCRIPTS_BD:
            ligacao.execute((PASTA_SQL / nome_script).read_text(encoding="utf-8"))


@pytest.fixture
def bd_teste():
    """Prepara a base de testes com o esquema e os dados de teste.

    Yields:
        Uma ligação aberta à base de testes, em modo autocommit, para o teste
        consultar ou alterar dados diretamente.
    """
    recriar_bd_de_testes()
    with bd.ligacao_direta() as ligacao:
        ligacao.autocommit = True
        yield ligacao


@pytest.fixture
def consultar(bd_teste):
    """Atalho para correr uma consulta e receber todas as linhas.

    Returns:
        Uma função `consultar(consulta, parametros=None)` que devolve a lista de linhas (tuplos).
    """

    def _consultar(consulta, parametros: tuple | None = None) -> list[tuple]:
        return bd_teste.execute(consulta, parametros).fetchall()

    return _consultar

