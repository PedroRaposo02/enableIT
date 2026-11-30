"""Ligação ao PostgreSQL (camada de dados).

Cada pedido HTTP abre a sua ligação e fecha-a no fim. É simples de explicar e chega
para o volume de utilização do projeto (não é preciso um pool de ligações).
"""

import psycopg

from app import config


def abrir_ligacao() -> psycopg.Connection:
    """Abre uma ligação nova à base de dados com os dados do `config`.

    Returns:
        Uma ligação psycopg. Usa-se com `with`, que faz commit no fim
        (ou rollback se houver erro) e fecha a ligação.

    Raises:
        psycopg.OperationalError: se a base de dados não responder.
    """
    return psycopg.connect(
        host=config.BD_HOST,
        port=config.BD_PORTA,
        dbname=config.BD_NOME,
        user=config.BD_UTILIZADOR,
        password=config.BD_PALAVRA_PASSE,
        connect_timeout=3,
    )


def base_dados_responde() -> bool:
    """Confirma se a base de dados está a responder.

    Returns:
        True se um `SELECT 1` correr sem erros, False caso contrário.
    """
    try:
        with abrir_ligacao() as ligacao:
            ligacao.execute("SELECT 1")
        return True
    except psycopg.Error:
        return False
