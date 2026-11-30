"""Ligação ao PostgreSQL (camada de dados).

As ligações ficam abertas num pool (psycopg_pool) e são reutilizadas pelos pedidos HTTP.
Abrir uma ligação nova obriga o PostgreSQL a arrancar um processo; num servidor com pouca
memória isso chegou a demorar mais de 3 segundos (ver docs/testes.md). Com o pool, isso só
acontece quando a aplicação arranca.
"""

import psycopg
from psycopg_pool import ConnectionPool

from app import config

MINIMO_LIGACOES = 2  # sempre abertas, prontas a usar
MAXIMO_LIGACOES = 10  # em hora de ponta; o PostgreSQL aceita 100

_pool: ConnectionPool | None = None


def dados_de_ligacao() -> dict:
    """Os dados para ligar ao PostgreSQL, lidos do `config`."""
    return {
        "host": config.BD_HOST,
        "port": config.BD_PORTA,
        "dbname": config.BD_NOME,
        "user": config.BD_UTILIZADOR,
        "password": config.BD_PALAVRA_PASSE,
        "connect_timeout": 3,
    }


def obter_pool() -> ConnectionPool:
    """Devolve o pool de ligações, criando-o da primeira vez que é preciso."""
    global _pool
    if _pool is None:
        _pool = ConnectionPool(
            kwargs=dados_de_ligacao(),
            min_size=MINIMO_LIGACOES,
            max_size=MAXIMO_LIGACOES,
            timeout=5,  # máximo de espera por uma ligação livre
            check=ConnectionPool.check_connection,  # confirma que a ligação ainda está viva antes de a dar
            open=True,
        )
    return _pool


def abrir_ligacao():
    """Empresta uma ligação do pool.

    Returns:
        Um gestor de contexto: `with abrir_ligacao() as ligacao:`. No fim faz commit
        (ou rollback se houver erro) e devolve a ligação ao pool, sem a fechar.

    Raises:
        psycopg_pool.PoolTimeout: se nenhuma ligação ficar livre a tempo.
        psycopg.OperationalError: se a base de dados não responder.
    """
    return obter_pool().connection()


def ligacao_direta() -> psycopg.Connection:
    """Abre uma ligação fora do pool (para os testes prepararem a base de dados).

    Returns:
        Uma ligação psycopg nova. Usa-se com `with`, que a fecha no fim.
    """
    return psycopg.connect(**dados_de_ligacao())


def base_dados_responde() -> bool:
    """Confirma se a base de dados está a responder.

    Returns:
        True se um `SELECT 1` correr sem erros, False caso contrário.
    """
    try:
        with abrir_ligacao() as ligacao:
            ligacao.execute("SELECT 1")
        return True
    except Exception:  # erro do psycopg ou do pool (PoolTimeout)
        return False
